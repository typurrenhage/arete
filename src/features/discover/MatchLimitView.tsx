import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Colors, Spacing, Type } from '@/src/constants/theme';
import { formatCountdown, nextWednesday7PM } from '@/src/utils/time';

interface Props {
  pendingCount?: number;
}

export function MatchLimitView({ pendingCount = 0 }: Props) {
  const [remaining, setRemaining] = useState(nextWednesday7PM().getTime() - Date.now());

  useEffect(() => {
    const t = setInterval(() => setRemaining(nextWednesday7PM().getTime() - Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  return (
    <View style={styles.root}>
      <Text style={styles.lock}>🔒</Text>
      <Text style={styles.title}>3/3 matches this week</Text>
      <Text style={styles.body}>Quality over quantity. Your matches are waiting in Connections.</Text>
      {pendingCount > 0 && (
        <Text style={styles.pending}>
          {pendingCount === 1
            ? '1 person liked you — they’ll match when your week resets.'
            : `${pendingCount} people liked you — they’ll match when your week resets.`}
        </Text>
      )}
      <Text style={styles.micro}>Resets in</Text>
      <Text style={styles.timer}>{formatCountdown(remaining)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: Spacing.md, gap: Spacing.sm },
  lock: { fontSize: 60 },
  title: { ...Type.headline(24), color: Colors.textPrimary },
  body: { ...Type.body(), color: Colors.textSecondary, textAlign: 'center' },
  pending: { ...Type.body(14), color: Colors.accent, textAlign: 'center' },
  micro: { ...Type.micro(), color: Colors.textSecondary },
  timer: { ...Type.headline(28), color: Colors.accent, fontVariant: ['tabular-nums'] },
});
