import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Platform, StyleSheet, View } from 'react-native';
import {
  Stack,
  useGlobalSearchParams,
  useRouter,
  useSegments,
} from 'expo-router';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import * as SplashScreen from 'expo-splash-screen';
import { useFonts } from 'expo-font';
import {
  PlayfairDisplay_400Regular,
  PlayfairDisplay_500Medium,
  PlayfairDisplay_600SemiBold,
  PlayfairDisplay_500Medium_Italic,
} from '@expo-google-fonts/playfair-display';
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
} from '@expo-google-fonts/inter';

import {
  AuthProvider,
  useAuth,
} from '../src/context/AuthContext';

import {
  CartProvider,
} from '../src/context/CartContext';

import {
  WishlistProvider,
} from '../src/context/WishlistContext';
import AnimatedSplash from '../src/components/common/AnimatedSplash';
import LoadingScreen from '../src/components/common/LoadingScreen';
import StartupStatusScreen from '../src/components/common/StartupStatusScreen';
import { getPostLoginRoute } from '../src/utils/authNavigation';
import { getCustomerNotifications } from '../src/services/notificationService';
import { getHomeData } from '../src/services/homeService';
import { checkInternetConnection } from '../src/utils/network';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';

SplashScreen.preventAutoHideAsync().catch(() => {});
SplashScreen.setOptions({ duration: 0, fade: false });

if (Platform.OS !== 'web') {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: false,
      shouldShowList: false,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

async function playCustomerNotificationSound(notification, requestPermission) {
  if (Platform.OS === 'web') return;

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('customer-updates', {
      name: 'Customer updates',
      importance: AndroidImportance.HIGH,
      sound: 'default',
    });
  }

  let permission = await Notifications.getPermissionsAsync();
  if (!permission.granted && requestPermission()) {
    permission = await Notifications.requestPermissionsAsync();
  }
  if (!permission.granted) return;

  await Notifications.scheduleNotificationAsync({
    content: {
      title: notification.title || 'Aumveda',
      body:
        notification.message ||
        notification.body ||
        'You have a new notification.',
      sound: 'default',
      data: { notificationId: String(notification.id) },
    },
    trigger:
      Platform.OS === 'android'
        ? { channelId: 'customer-updates' }
        : null,
  });
}

function NotificationSoundListener() {
  const { loading, isAuthenticated, token, user } = useAuth();

  useEffect(() => {
    if (
      loading ||
      !isAuthenticated ||
      !token ||
      Platform.OS === 'web'
    ) {
      return undefined;
    }

    let active = true;
    let hasBaseline = false;
    let latestNotificationId = null;
    let isChecking = false;
    let permissionRequestAttempted = false;

    const refreshLatestNotification = async () => {
      if (
        isChecking ||
        (AppState.currentState && AppState.currentState !== 'active')
      ) {
        return;
      }
      isChecking = true;

      try {
        const result = await getCustomerNotifications({ limit: 1 });
        if (!active) return;

        const latestNotification = result.items[0];
        const latestId =
          latestNotification?.id === null ||
          latestNotification?.id === undefined
            ? null
            : String(latestNotification.id);

        if (
          hasBaseline &&
          latestId &&
          latestId !== latestNotificationId
        ) {
          await playCustomerNotificationSound(
            latestNotification,
            () => {
              if (permissionRequestAttempted) return false;
              permissionRequestAttempted = true;
              return true;
            },
          );
        }

        latestNotificationId = latestId;
        hasBaseline = true;
      } catch (error) {
        console.error('Unable to check for new customer notifications:', error);
      } finally {
        isChecking = false;
      }
    };

    void refreshLatestNotification();
    const intervalId = setInterval(refreshLatestNotification, 30_000);
    const appStateSubscription = AppState.addEventListener(
      'change',
      (state) => {
        if (state === 'active') void refreshLatestNotification();
      },
    );

    return () => {
      active = false;
      clearInterval(intervalId);
      appStateSubscription.remove();
    };
  }, [isAuthenticated, loading, token, user?.id]);

  return null;
}

function AppNavigator() {
  const {
    loading,
    isAuthenticated,
  } = useAuth();

  const router = useRouter();
  const segments = useSegments();
  const params = useGlobalSearchParams();


  useEffect(() => {
    if (loading) {
      return;
    }

    const isInAuthGroup = segments[0] === '(auth)';

    // Logged-in users should not remain on login/ screens.
    if (isAuthenticated && isInAuthGroup) {
      router.replace(getPostLoginRoute(params.returnTo));
    }
  }, [loading, isAuthenticated, segments, router, params.returnTo]);

  return (
    <>
      <NotificationSoundListener />
      <Stack
        screenOptions={{
          headerShown: false,
        }}
      />
    </>
  );
}

function RootStartupController() {
  const {
    loading: authLoading,
    token,
    restoreSession,
  } = useAuth();

  const [fontsLoaded, fontError] = useFonts({
    PlayfairRegular: PlayfairDisplay_400Regular,
    PlayfairMedium: PlayfairDisplay_500Medium,
    PlayfairSemiBold: PlayfairDisplay_600SemiBold,
    PlayfairItalic: PlayfairDisplay_500Medium_Italic,
    InterRegular: Inter_400Regular,
    InterMedium: Inter_500Medium,
    InterSemiBold: Inter_600SemiBold,
  });

  const [bootstrapStatus, setBootstrapStatus] = useState('checking');
  const [startupError, setStartupError] = useState('');
  const [startupCompleted, setStartupCompleted] = useState(false);
  const [splashEnded, setSplashEnded] = useState(false);
  const [splashDismissed, setSplashDismissed] = useState(false);

  const runIdRef = useRef(0);
  const mountedRef = useRef(true);
  const tokenRef = useRef(token);

  useEffect(() => {
    tokenRef.current = token;
  }, [token]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const fontsReady = fontsLoaded || Boolean(fontError);
  const fontsReadyRef = useRef(fontsReady);
  const authLoadingRef = useRef(authLoading);

  useEffect(() => {
    fontsReadyRef.current = fontsReady;
  }, [fontsReady]);

  useEffect(() => {
    authLoadingRef.current = authLoading;
  }, [authLoading]);

  const executeBootstrap = useCallback(
    async ({ isRetry = false } = {}) => {
      const runId = ++runIdRef.current;

      try {
        const online = await checkInternetConnection();
        if (!mountedRef.current || runId !== runIdRef.current) return;

        if (!online) {
          setStartupError('');
          setBootstrapStatus('offline');
          return;
        }

        if (isRetry) {
          await restoreSession();
          if (!mountedRef.current || runId !== runIdRef.current) return;
        }

        await getHomeData({
          token: tokenRef.current,
          forceRefresh: isRetry,
          throwOnError: true,
          timeoutMs: 12000,
        });
        if (!mountedRef.current || runId !== runIdRef.current) return;
        setStartupError('');
        setBootstrapStatus('ok');
        if (isRetry && !authLoadingRef.current && fontsReadyRef.current) {
          setStartupCompleted(true);
        }
      } catch (error) {
        console.error('Startup initialization error:', error);
        const stillOnline = await checkInternetConnection();
        if (!mountedRef.current || runId !== runIdRef.current) return;
        setStartupError(
          error?.message || "We couldn't load the app. Please try again.",
        );
        setBootstrapStatus(stillOnline ? 'error' : 'offline');
      }
    },
    [restoreSession],
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      void executeBootstrap({ isRetry: false });
    }, 0);
    return () => clearTimeout(timer);
  }, [executeBootstrap]);

  const initState = startupCompleted
    ? 'ready'
    : bootstrapStatus === 'offline'
      ? 'offline'
      : bootstrapStatus === 'error'
        ? 'error'
        : bootstrapStatus === 'ok' && !authLoading && fontsReady
          ? 'ready'
          : 'initializing';

  const handleVideoEnd = useCallback(() => {
    setSplashEnded(true);
  }, []);

  const handleSplashDismissed = useCallback(() => {
    if (initState === 'ready') {
      setStartupCompleted(true);
    }
    setSplashDismissed(true);
  }, [initState]);

  const handleRetry = useCallback(() => {
    setStartupError('');
    setBootstrapStatus('checking');
    void executeBootstrap({ isRetry: true });
  }, [executeBootstrap]);

  return (
    <View style={styles.root}>
      {initState === 'ready' ? (
        <AppNavigator />
      ) : (splashEnded || splashDismissed) &&
        (initState === 'offline' || initState === 'error') ? (
        <StartupStatusScreen
          type={initState}
          detail={startupError}
          onRetry={handleRetry}
        />
      ) : splashDismissed ? (
        <LoadingScreen />
      ) : null}

      {!splashDismissed && (
        <View style={styles.splashOverlay} pointerEvents="auto">
          <AnimatedSplash
            onVideoEnd={handleVideoEnd}
            onDismissed={handleSplashDismissed}
            isReadyToExit={initState !== 'initializing'}
            showLoader={splashEnded && initState === 'initializing'}
          />
        </View>
      )}
    </View>
  );
}

class StartupErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error) {
    console.error('Unhandled startup/render error:', error);
    SplashScreen.hideAsync().catch(() => {});
  }

  handleRetry = () => {
    this.setState({ error: null });
  };

  render() {
    if (this.state.error) {
      return (
        <StartupStatusScreen
          type="error"
          detail={
            this.state.error?.message ||
            "We couldn't load the app. Please try again."
          }
          onRetry={this.handleRetry}
        />
      );
    }

    return this.props.children;
  }
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <StartupErrorBoundary>
        <AuthProvider>
          <CartProvider>
            <WishlistProvider>
              <RootStartupController />
            </WishlistProvider>
          </CartProvider>
        </AuthProvider>
      </StartupErrorBoundary>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  splashOverlay: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 9999,
    elevation: 9999,
    backgroundColor: '#FFFFFF',
  },
});