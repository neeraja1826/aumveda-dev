import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Animated, StyleSheet, View } from 'react-native';
import { VideoView, useVideoPlayer } from 'expo-video';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors } from '../../theme/colors';

const SPLASH_VIDEO = require('../../../assets/AUMVEDA_WELLNESS_logo_reveal_ani\u2026_23319db9_t0-5_1080p.mp4');

// Speed up customer splash playback (~5s clip -> ~1.67s at 3.0x).
const SPLASH_PLAYBACK_RATE = 3.0;
const SPLASH_FINISH_FAILSAFE_MS = 2400;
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

  const videoEndedRef = useRef(false);
  const dismissedRef = useRef(false);
  const nativeSplashHiddenRef = useRef(false);

  const hideNativeSplash = useCallback(() => {
    if (nativeSplashHiddenRef.current) return;
    nativeSplashHiddenRef.current = true;
    SplashScreen.hideAsync().catch(() => { });
  }, []);

  const markVideoEnded = useCallback(() => {
    if (videoEndedRef.current) return;
    videoEndedRef.current = true;
    hideNativeSplash();
    setVideoEnded(true);
    onVideoEnd?.();
  }, [hideNativeSplash, onVideoEnd]);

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

    const finishTimer = setTimeout(markVideoEnded, SPLASH_FINISH_FAILSAFE_MS);

    const endSubscription = player.addListener('playToEnd', markVideoEnded);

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
          markVideoEnded();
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

  return (
    <Animated.View
      style={[styles.overlay, { opacity: fadeAnim }]}
      pointerEvents="auto"
    >
      <StatusBar style="dark" />
      <View style={styles.videoContainer}>
        <VideoView
          player={player}
          style={styles.video}
          surfaceType="textureView"
          contentFit="contain"
          nativeControls={false}
          allowsPictureInPicture={false}
          useExoShutter={false}
          onFirstFrameRender={hideNativeSplash}
        />

        {videoEnded && showLoader && (
          <Animated.View
            style={[
              styles.loaderOverlay,
              {
                opacity: loaderAnim,
                paddingBottom: Math.max(insets.bottom + 32, 48),
              },
            ]}
          >
            <ActivityIndicator size="large" color={colors.primary} />
          </Animated.View>
        )}
      </View>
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
  loaderOverlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
