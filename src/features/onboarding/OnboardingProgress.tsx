import { StyleSheet, View } from 'react-native';
import { Colors } from '@/src/constants/theme';

interface Props {
  step: number; // 1..5 — name=1, tags=2, intent=3, bio=4, preview=5
}

const TOTAL = 5;

export function OnboardingProgress({ step }: Props) {
  // Always cap at 95% during onboarding. Submit navigates away before 100% would render.
  const pct = Math.min(step / TOTAL, 0.95);
  return (
    <View style={styles.track}>
      <View style={[styles.fill, { width: `${pct * 100}%` }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  track: { height: 3, backgroundColor: Colors.surface2, marginVertical: 6 },
  fill: { height: 3, backgroundColor: Colors.accent },
});
