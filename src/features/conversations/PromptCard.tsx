import { Pressable, StyleSheet, Text } from 'react-native';
import { Colors, Radius, Spacing, Type } from '@/src/constants/theme';

interface Props {
  text: string;
  onPress?: () => void;
}

export function PromptCard({ text, onPress }: Props) {
  return (
    <Pressable onPress={onPress} style={styles.card}>
      <Text style={styles.label}>PROMPT</Text>
      <Text style={styles.body} numberOfLines={3}>
        {text}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.card,
    borderLeftWidth: 2,
    borderLeftColor: Colors.accent,
    padding: Spacing.sm,
    gap: 6,
  },
  label: {
    ...Type.micro(),
    color: Colors.accent,
    letterSpacing: 1,
  },
  body: {
    ...Type.body(16),
    color: Colors.ink,
  },
});
