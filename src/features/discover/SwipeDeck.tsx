import * as Haptics from 'expo-haptics';
import { useEffect } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  Extrapolation,
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { DiscoverCard } from './DiscoverCard';
import { MatchingConfig } from '@/src/constants/config';
import { Colors } from '@/src/constants/theme';
import type { User } from '@/src/models/types';

interface Props {
  candidates: User[];
  currentIndex: number;
  onSwipeRight: () => void;
  onSwipeLeft: () => void;
}

export function SwipeDeck({ candidates, currentIndex, onSwipeRight, onSwipeLeft }: Props) {
  const { width: SCREEN_W } = useWindowDimensions();
  const x = useSharedValue(0);
  const y = useSharedValue(0);

  // Reset shared values when the top card changes (after a swipe).
  useEffect(() => {
    x.value = 0;
    y.value = 0;
  }, [currentIndex, x, y]);

  const top = candidates[currentIndex];
  const next = candidates[currentIndex + 1];
  const third = candidates[currentIndex + 2];

  const animStyle = useAnimatedStyle(() => {
    const rot = interpolate(
      x.value,
      [-SCREEN_W, 0, SCREEN_W],
      [-MatchingConfig.maxRotationDeg, 0, MatchingConfig.maxRotationDeg],
      Extrapolation.CLAMP,
    );
    return {
      transform: [
        { translateX: x.value },
        { translateY: y.value },
        { rotate: `${rot}deg` },
      ],
    };
  });

  const connectStyle = useAnimatedStyle(() => ({
    opacity: interpolate(x.value, [0, 80], [0, 1], Extrapolation.CLAMP),
  }));
  const passStyle = useAnimatedStyle(() => ({
    opacity: interpolate(x.value, [-80, 0], [1, 0], Extrapolation.CLAMP),
  }));

  const triggerSwipe = (right: boolean) => {
    Haptics.impactAsync(right ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Light);
    if (right) onSwipeRight();
    else onSwipeLeft();
  };

  const flyOff = (right: boolean) => {
    'worklet';
    x.value = withTiming(right ? SCREEN_W * 1.5 : -SCREEN_W * 1.5, { duration: 250 });
    runOnJS(triggerSwipe)(right);
  };

  const pan = Gesture.Pan()
    .onUpdate((e) => {
      x.value = e.translationX;
      y.value = e.translationY;
    })
    .onEnd(() => {
      if (Math.abs(x.value) > MatchingConfig.swipeThreshold) {
        flyOff(x.value > 0);
      } else {
        x.value = withSpring(0);
        y.value = withSpring(0);
      }
    });

  if (!top) return null;

  return (
    <View style={styles.deck}>
      {third && (
        <View style={[styles.layer, { transform: [{ scale: 0.9 }, { translateY: 24 }] }]}>
          <DiscoverCard user={third} showBio={false} />
        </View>
      )}
      {next && (
        <View style={[styles.layer, { transform: [{ scale: 0.95 }, { translateY: 12 }] }]}>
          <DiscoverCard user={next} showBio={false} />
        </View>
      )}
      <GestureDetector gesture={pan}>
        <Animated.View style={[styles.layer, animStyle]}>
          <DiscoverCard user={top} />
          <Animated.View style={[styles.labelLeft, connectStyle]}>
            <View style={styles.connectBox}>
              <Animated.Text style={styles.connectText}>CONNECT</Animated.Text>
            </View>
          </Animated.View>
          <Animated.View style={[styles.labelRight, passStyle]}>
            <View style={styles.passBox}>
              <Animated.Text style={styles.passText}>PASS</Animated.Text>
            </View>
          </Animated.View>
        </Animated.View>
      </GestureDetector>
    </View>
  );
}

const styles = StyleSheet.create({
  deck: { flex: 1, justifyContent: 'center' },
  layer: { position: 'absolute', left: 16, right: 16 },
  labelLeft: { position: 'absolute', top: 16, left: 16, transform: [{ rotate: '-15deg' }] },
  labelRight: { position: 'absolute', top: 16, right: 16, transform: [{ rotate: '15deg' }] },
  connectBox: { borderWidth: 3, borderColor: Colors.accent, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 6 },
  connectText: { color: Colors.accent, fontSize: 22, fontWeight: '900' },
  passBox: { borderWidth: 3, borderColor: Colors.inkSoft, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 6 },
  passText: { color: Colors.inkSoft, fontSize: 22, fontWeight: '900' },
});
