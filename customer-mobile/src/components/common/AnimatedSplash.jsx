import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Animated, StyleSheet, View } from 'react-native';
import { VideoView, useVideoPlayer } from 'expo-video';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors } from '../../theme/colors';

const SPLASH_VIDEO = require('../../../assets/AUMVEDA_WELLNESS_logo_reveal_ani\u2026_23319db9_t0-5_1080p.mp4');

// Sped-up playback (~5s 1080p clip -> ~2.2s at 2.25x) compatible with mobile decoders.
const SPLASH_PLAYBACK_RATE = 2.25;
const SPLASH_FINISH_FAILSAFE_MS = 5500;
const NATIVE_HIDE_FAILSAFE_MS = 120;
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
  const [firstFrameRendered, setFirstFrameRendered] = useState(false);
  const [videoEnded, setVideoEnded] = useState(false);

  const videoEndedRef = useRef(false);
  const dismissedRef = useRef(false);
  const nativeSplashHiddenRef = useRef(false);
  const rateFallbackAppliedRef = useRef(false);

  const hideNativeSplash = useCallback(() => {
    if (nativeSplashHiddenRef.current) return;
    nativeSplashHiddenRef.current = true;
    SplashScreen.hideAsync().catch(() => {});
  }, []);

  const markVideoEnded = useCallback(() => {
    if (videoEndedRef.current) return;
    videoEndedRef.current = true;
    hideNativeSplash();
    setVideoEnded(true);
    onVideoEnd?.();
  }, [hideNativeSplash, onVideoEnd]);

  const handleFirstFrameRender = useCallback(() => {
    setFirstFrameRendered(true);
    hideNativeSplash();
  }, [hideNativeSplash]);

  const player = useVideoPlayer(SPLASH_VIDEO, (videoPlayer) => {
    videoPlayer.loop = false;
    videoPlayer.muted = true;
    videoPlayer.audioMixingMode = 'mixWithOthers';
    videoPlayer.playbackRate = SPLASH_PLAYBACK_RATE;
    videoPlayer.play();
  });

  useEffect(() => {
    // Release native SplashScreen shortly after mount so Android's onPreDraw
    // never blocks TextureView attachment, while preFrameVeil keeps #FFFFFF.
    const nativeHideTimer = setTimeout(hideNativeSplash, NATIVE_HIDE_FAILSAFE_MS);

    const finishTimer = setTimeout(markVideoEnded, SPLASH_FINISH_FAILSAFE_MS);

    const endSubscription = player.addListener('playToEnd', markVideoEnded);

    const statusSubscription = player.addListener(
      'statusChange',
      ({ status }) => {
        if (status === 'readyToPlay' && !videoEndedRef.current) {
          hideNativeSplash();
          player.muted = true;
          if (!rateFallbackAppliedRef.current) {
            player.playbackRate = SPLASH_PLAYBACK_RATE;
          }
          if (!player.playing) {
            player.play();
          }
        } else if (status === 'error') {
          if (!rateFallbackAppliedRef.current) {
            rateFallbackAppliedRef.current = true;
            player.playbackRate = 1.0;
            player.replay();
            return;
          }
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
          onFirstFrameRender={handleFirstFrameRender}
        />

        {!firstFrameRendered && (
          <View style={styles.preFrameVeil} pointerEvents="none" />
        )}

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
    backgroundColor: '#FFFFFF',
  },
  preFrameVeil: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#FFFFFF',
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
