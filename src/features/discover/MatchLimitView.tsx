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
      <Text style={styles.title}>3 of 3 this week.</Text>
      <Text style={styles.body}>Quality over quantity. Your matches are waiting in Friends.</Text>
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
  root: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.md,
    gap: Spacing.sm,
    backgroundColor: Colors.background,
  },
  title: { ...Type.headline(28), color: Colors.ink, textAlign: 'center' },
  body: { ...Type.body(), color: Colors.inkSoft, textAlign: 'center' },
  pending: { ...Type.body(14), color: Colors.warning, textAlign: 'center' },
  micro: { ...Type.micro(), color: Colors.inkSoft, marginTop: Spacing.md },
  timer: { ...Type.mono(32), color: Colors.ink, fontVariant: ['tabular-nums'] },
});
