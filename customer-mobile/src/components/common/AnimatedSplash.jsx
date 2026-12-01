import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Platform, StyleSheet, View } from 'react-native';
import { VideoView, useVideoPlayer } from 'expo-video';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';

const SPLASH_VIDEO = require('../../../assets/AUMVEDA_WELLNESS_logo_reveal_ani\u2026_23319db9_t0-5_1080p.mp4');

const SPLASH_PLAYBACK_RATE = 2.0;
const SPLASH_FINISH_FAILSAFE_MS = 3200;
const FADE_DURATION_MS = 180;

export default function AnimatedSplash({ onFinish }) {
  const [fadeAnim] = useState(() => new Animated.Value(1));
  const finishedRef = useRef(false);
  const nativeSplashHiddenRef = useRef(false);

  const hideNativeSplash = useCallback(() => {
    if (nativeSplashHiddenRef.current) return;
    nativeSplashHiddenRef.current = true;
    SplashScreen.hideAsync().catch(() => {});
  }, []);

  const finishSplash = useCallback(() => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    hideNativeSplash();

    Animated.timing(fadeAnim, {
      toValue: 0,
      duration: FADE_DURATION_MS,
      useNativeDriver: true,
    }).start(() => {
      onFinish?.();
    });
  }, [fadeAnim, hideNativeSplash, onFinish]);

  const player = useVideoPlayer(SPLASH_VIDEO, (videoPlayer) => {
    videoPlayer.loop = false;
    videoPlayer.muted = Platform.OS === 'web';
    videoPlayer.playbackRate = SPLASH_PLAYBACK_RATE;
    videoPlayer.play();
  });

  useEffect(() => {
    // Release native SplashScreen immediately so Android's contentView onPreDraw
    // does not block VideoView from rendering its first frame.
    hideNativeSplash();

    const finishTimer = setTimeout(finishSplash, SPLASH_FINISH_FAILSAFE_MS);

    const endSubscription = player.addListener('playToEnd', finishSplash);
    const statusSubscription = player.addListener(
      'statusChange',
      ({ status }) => {
        if (status === 'readyToPlay' && !finishedRef.current) {
          player.playbackRate = SPLASH_PLAYBACK_RATE;
          if (!player.playing) {
            player.play();
          }
        } else if (status === 'error') {
          finishSplash();
        }
      },
    );

    return () => {
      clearTimeout(finishTimer);
      endSubscription.remove();
      statusSubscription.remove();
    };
  }, [finishSplash, hideNativeSplash, player]);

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
});
