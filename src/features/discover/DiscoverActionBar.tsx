import { useEffect } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { X } from 'lucide-react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  interpolateColor,
} from 'react-native-reanimated';
import { Colors, Spacing, Type } from '@/src/constants/theme';

interface Props {
  candidateName: string;
  // Briefly true after a Connect tap. Animates the button orange and renders the
  // "Sent to {name}" line below. Parent flips it back to false after ~1.5s.
  sent: boolean;
  // The name to display in the ack line — may differ from candidateName if the
  // deck has already advanced. Parent controls this.
  ackName: string | null;
  disabled?: boolean;
  onPass: () => void;
  onConnect: () => void;
}

export function DiscoverActionBar({ candidateName, sent, ackName, disabled, onPass, onConnect }: Props) {
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.value = withTiming(sent ? 1 : 0, { duration: 150 });
  }, [sent, progress]);

  const connectStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(progress.value, [0, 1], [Colors.ink, Colors.accent]),
  }));

  const alphaStyle = useAnimatedStyle(() => ({
    color: interpolateColor(progress.value, [0, 1], [Colors.accent, Colors.surface]),
  }));

  return (
    <View>
      <View style={styles.row}>
        <Pressable
          onPress={onPass}
          disabled={disabled}
          style={[styles.passBtn, disabled && styles.disabled]}
          accessibilityLabel="Pass"
          hitSlop={6}>
          <X color={Colors.ink} size={20} strokeWidth={2} />
        </Pressable>
        <Pressable
          onPress={onConnect}
          disabled={disabled}
          style={[styles.connectWrap, disabled && styles.disabled]}
          accessibilityLabel={`Connect with ${candidateName}`}
          hitSlop={6}>
          <Animated.View style={[styles.connectBtn, connectStyle]}>
            <Animated.Text style={[styles.alpha, alphaStyle]}>α</Animated.Text>
            <Text style={styles.connectLabel}>Connect</Text>
          </Animated.View>
        </Pressable>
      </View>
      <View style={styles.ackRow}>
        {sent && ackName && <Text style={styles.ackText}>Sent to {ackName}</Text>}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.sm,
    paddingBottom: Spacing.xs,
  },
  passBtn: {
    width: 72,
    height: 56,
    borderRadius: 28,
    backgroundColor: Colors.surface2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  connectWrap: { flex: 1 },
  connectBtn: {
    height: 56,
    borderRadius: 28,
    paddingHorizontal: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
  },
  alpha: {
    fontFamily: Platform.select({ ios: 'Times New Roman', android: 'serif', default: 'serif' }),
    fontStyle: 'italic',
    fontWeight: '700',
    fontSize: 22,
  },
  connectLabel: { ...Type.label(), fontSize: 16, color: Colors.surface },
  disabled: { opacity: 0.4 },
  ackRow: {
    height: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ackText: { ...Type.micro(), color: Colors.accent },
});
