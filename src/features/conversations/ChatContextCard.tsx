import { StyleSheet, Text, View } from 'react-native';
import { Colors, Radius, Spacing, Type } from '@/src/constants/theme';

interface Props {
  myAnswer: string;
  theirAnswer: string;
  theirName: string;
}

export function ChatContextCard({ myAnswer, theirAnswer, theirName }: Props) {
  return (
    <View style={styles.card}>
      <Text style={styles.cardHeader}>WHAT YOU&apos;RE BOTH BUILDING</Text>
      <View style={styles.section}>
        <Text style={styles.label}>You</Text>
        <Text style={styles.body}>{myAnswer}</Text>
      </View>
      <View style={styles.divider} />
      <View style={styles.section}>
        <Text style={styles.label}>{theirName}</Text>
        <Text style={styles.body}>{theirAnswer}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.card,
    borderLeftWidth: 3,
    borderLeftColor: Colors.accent,
    padding: Spacing.sm,
    marginBottom: Spacing.sm,
    gap: Spacing.xs,
  },
  cardHeader: { ...Type.micro(), color: Colors.accent, letterSpacing: 1, marginBottom: 2 },
  section: { gap: 2 },
  label: { ...Type.micro(), color: Colors.inkSoft, letterSpacing: 0.5 },
  body: { ...Type.body(15), color: Colors.ink },
  divider: { height: 1, backgroundColor: Colors.divider },
});
