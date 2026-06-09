import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Colors, Radius, Spacing } from '@/src/constants/theme';

export const REACTION_EMOJIS = ['❤️', '🔥', '👏', '😂', '💡'] as const;

export function ReactionBar({ onPick }: { onPick: (emoji: string) => void }) {
  return (
    <View style={styles.bar}>
      {REACTION_EMOJIS.map((e) => (
        <Pressable key={e} hitSlop={6} onPress={() => onPick(e)} style={styles.btn}>
          <Text style={styles.emoji}>{e}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    backgroundColor: Colors.surface,
    borderRadius: Radius.button,
    paddingHorizontal: Spacing.xs,
    paddingVertical: 4,
    gap: Spacing.xs,
    alignSelf: 'flex-start',
  },
  btn: { paddingHorizontal: 2 },
  emoji: { fontSize: 22 },
});
