import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Image,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { VideoView, useVideoPlayer } from 'expo-video';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors } from '../../theme/colors';

const SPLASH_VIDEO = require('../../../assets/AUMVEDA_WELLNESS_logo_reveal_ani\u2026_23319db9_t0-5_1080p.mp4');
const AUMVEDA_LOGO = require('../../../assets/aumveda-auth-logo.jpg');

// Speed up customer splash playback (~5s clip -> ~2.0s at 2.5x).
const SPLASH_PLAYBACK_RATE = 2.5;
const SPLASH_FINISH_FAILSAFE_MS = 2800;
const NATIVE_HIDE_FAILSAFE_MS = 160;
const FADE_DURATION_MS = 180;

export default function AnimatedSplash({
  onVideoEnd,
  onDismissed,
  isReadyToExit = false,
  showLoader = false,
}) {
  const insets = useSafeAreaInsets();
  const [fadeAnim] = useState(() => new Animated.Value(1));
  const [loaderAnim] = useState(() => new Animated.Value(0));
  const [videoEnded, setVideoEnded] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);

  const videoEndedRef = useRef(false);
  const dismissedRef = useRef(false);
  const firstFrameRenderedRef = useRef(false);
  const nativeSplashHiddenRef = useRef(false);

  const hideNativeSplash = useCallback(() => {
    if (nativeSplashHiddenRef.current) return;
    nativeSplashHiddenRef.current = true;
    SplashScreen.hideAsync().catch(() => {});
  }, []);

  const markVideoEnded = useCallback(
    (failed = false) => {
      if (videoEndedRef.current) return;
      videoEndedRef.current = true;
      hideNativeSplash();
      if (failed) {
        setVideoFailed(true);
      }
      setVideoEnded(true);
      onVideoEnd?.();
    },
    [hideNativeSplash, onVideoEnd],
  );

  const player = useVideoPlayer(SPLASH_VIDEO, (videoPlayer) => {
    videoPlayer.loop = false;
    videoPlayer.muted = true;
    videoPlayer.audioMixingMode = 'mixWithOthers';
    videoPlayer.playbackRate = SPLASH_PLAYBACK_RATE;
    videoPlayer.play();
  });

  useEffect(() => {
    // Allow Android TextureView to attach and render its first frame promptly
    // without blocking on Android's native splash OnPreDrawListener.
    const nativeHideTimer = setTimeout(
      hideNativeSplash,
      NATIVE_HIDE_FAILSAFE_MS,
    );

    const finishTimer = setTimeout(() => {
      markVideoEnded(!firstFrameRenderedRef.current);
    }, SPLASH_FINISH_FAILSAFE_MS);

    const endSubscription = player.addListener('playToEnd', () => {
      markVideoEnded(false);
    });

    const statusSubscription = player.addListener(
      'statusChange',
      ({ status }) => {
        if (status === 'readyToPlay' && !videoEndedRef.current) {
          hideNativeSplash();
          player.muted = true;
          player.playbackRate = SPLASH_PLAYBACK_RATE;
          if (!player.playing) {
            player.play();
          }
        } else if (status === 'error') {
          markVideoEnded(true);
        }
      },
    );

    return () => {
      clearTimeout(nativeHideTimer);
      clearTimeout(finishTimer);
      endSubscription.remove();
      statusSubscription.remove();
    };
  }, [hideNativeSplash, markVideoEnded, player]);

  useEffect(() => {
    if (!videoEnded || !showLoader) {
      return;
    }

    Animated.timing(loaderAnim, {
      toValue: 1,
      duration: FADE_DURATION_MS,
      useNativeDriver: true,
    }).start();
  }, [loaderAnim, showLoader, videoEnded]);

  useEffect(() => {
    if (!videoEnded || !isReadyToExit || dismissedRef.current) {
      return;
    }

    dismissedRef.current = true;
    const dismissTimer = setTimeout(() => {
      Animated.timing(fadeAnim, {
        toValue: 0,
        duration: FADE_DURATION_MS,
        useNativeDriver: true,
      }).start(() => {
        onDismissed?.();
      });
    }, 90);

    return () => clearTimeout(dismissTimer);
  }, [fadeAnim, isReadyToExit, onDismissed, videoEnded]);

  const handleFirstFrameRender = useCallback(() => {
    firstFrameRenderedRef.current = true;
    hideNativeSplash();
  }, [hideNativeSplash]);

  return (
    <Animated.View
      style={[styles.overlay, { opacity: fadeAnim }]}
      pointerEvents="auto"
    >
      <StatusBar style="dark" />
      {videoFailed ? (
        <View style={styles.fallbackContainer}>
          <View style={styles.fallbackLogoWrap}>
            <Image
              source={AUMVEDA_LOGO}
              style={styles.fallbackLogo}
              resizeMode="cover"
            />
          </View>
          <Text style={styles.brandTitle}>AUMVEDA</Text>
          <ActivityIndicator
            size="large"
            color={colors.primary}
            style={styles.fallbackSpinner}
          />
          <Text style={styles.loadingText}>Loading...</Text>
        </View>
      ) : (
        <View style={styles.videoContainer}>
          <VideoView
            player={player}
            style={styles.video}
            surfaceType="textureView"
            contentFit="contain"
            nativeControls={false}
            allowsPictureInPicture={false}
            useExoShutter={false}
            onFirstFrameRender={handleFirstFrameRender}
          />

          {videoEnded && showLoader && (
            <Animated.View
              style={[
                styles.loaderFooter,
                {
                  opacity: loaderAnim,
                  paddingBottom: Math.max(insets.bottom + 24, 38),
                },
              ]}
            >
              <Text style={styles.brandTitle}>AUMVEDA</Text>
              <View style={styles.loaderRow}>
                <ActivityIndicator size="small" color={colors.primary} />
                <Text style={styles.loadingText}>Loading...</Text>
              </View>
            </Animated.View>
          )}
        </View>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    width: '100%',
    height: '100%',
    backgroundColor: '#FFFFFF',
  },
  videoContainer: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  video: {
    width: '100%',
    height: '100%',
  },
  loaderFooter: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 14,
    paddingHorizontal: 24,
  },
  brandTitle: {
    color: colors.primary,
    fontSize: 18,
    fontWeight: '900',
    letterSpacing: 3,
  },
  loaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 10,
  },
  loadingText: {
    color: colors.textSecondary,
    fontSize: 13,
    fontWeight: '600',
  },
  fallbackContainer: {
    flex: 1,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  fallbackLogoWrap: {
    width: 78,
    height: 78,
    borderRadius: 22,
    overflow: 'hidden',
    backgroundColor: '#FEF3ED',
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 16,
  },
  fallbackLogo: {
    width: '100%',
    height: '100%',
  },
  fallbackSpinner: {
    marginTop: 22,
    marginBottom: 10,
  },
});
