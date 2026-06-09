import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Colors, Radius, Spacing, Type } from '@/src/constants/theme';

export type MeetState = 'available' | 'waiting' | 'mutual';

interface Props {
  state: MeetState;
  partnerName: string;
  onExpress: () => void;
}

export function MeetCard({ state, partnerName, onExpress }: Props) {
  if (state === 'mutual') {
    return (
      <View style={[styles.card, styles.cardMutual]}>
        <Text style={styles.mutualTitle}>🎉 You both want to meet up</Text>
        <Text style={styles.mutualBody}>Pick a time that works and say so below.</Text>
      </View>
    );
  }
  if (state === 'waiting') {
    return (
      <View style={styles.card}>
        <Text style={styles.waitingText}>
          You&apos;re open to meeting — {partnerName} will see this only if they are too.
        </Text>
      </View>
    );
  }
  return (
    <View style={styles.card}>
      <Text style={styles.availableText}>Hitting it off? Take it off the app.</Text>
      <Pressable style={styles.cta} onPress={onExpress}>
        <Text style={styles.ctaText}>I&apos;d be up for meeting</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.card,
    padding: Spacing.sm,
    marginBottom: Spacing.xs,
    gap: 6,
  },
  cardMutual: { borderLeftWidth: 3, borderLeftColor: Colors.accent },
  availableText: { ...Type.body(14), color: Colors.ink },
  cta: {
    alignSelf: 'flex-start',
    backgroundColor: Colors.ink,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 8,
    borderRadius: Radius.button,
    marginTop: 2,
  },
  ctaText: { ...Type.label(), fontSize: 13, color: Colors.surface },
  waitingText: { ...Type.body(13), color: Colors.inkSoft },
  mutualTitle: { ...Type.label(), fontSize: 15, color: Colors.ink },
  mutualBody: { ...Type.body(13), color: Colors.inkSoft },
});
