import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Avatar } from '@/src/components/Avatar';
import { Colors, Radius, Spacing, Type } from '@/src/constants/theme';
import type { User } from '@/src/models/types';

interface Props {
  introducerName: string;
  other: User;
  note: string;
  onAccept: () => void;
  onPass: () => void;
}

export function IntroductionCard({ introducerName, other, note, onAccept, onPass }: Props) {
  return (
    <View style={styles.card}>
      <Text style={styles.kicker}>INTRODUCTION</Text>
      <View style={styles.row}>
        <Avatar name={other.name} size={44} imageURL={other.profileImageURLs[0] ?? null} />
        <View style={styles.text}>
          <Text style={styles.title}>
            {introducerName} thinks you should meet {other.name}
          </Text>
          {note.trim().length > 0 && <Text style={styles.note}>“{note.trim()}”</Text>}
        </View>
      </View>
      <View style={styles.actions}>
        <Pressable style={styles.pass} onPress={onPass} hitSlop={6}>
          <Text style={styles.passText}>Pass</Text>
        </Pressable>
        <Pressable style={styles.accept} onPress={onAccept}>
          <Text style={styles.acceptText}>Connect</Text>
        </Pressable>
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
    gap: Spacing.xs,
  },
  kicker: { ...Type.micro(), color: Colors.accent, letterSpacing: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  text: { flex: 1, gap: 2 },
  title: { ...Type.body(15), color: Colors.ink },
  note: { ...Type.body(13), color: Colors.inkSoft, fontStyle: 'italic' },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: Spacing.sm, marginTop: 2 },
  pass: { paddingHorizontal: Spacing.sm, paddingVertical: 8 },
  passText: { ...Type.label(), fontSize: 13, color: Colors.inkSoft },
  accept: {
    backgroundColor: Colors.ink,
    paddingHorizontal: Spacing.md,
    paddingVertical: 8,
    borderRadius: Radius.button,
  },
  acceptText: { ...Type.label(), fontSize: 13, color: Colors.surface },
});
