import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Colors, Radius, Spacing, Type } from '@/src/constants/theme';

interface Props {
  question: string;
  /** The current user's reusable saved answer (null if they haven't written one). */
  savedAnswer: string | null;
  /** Drop the saved answer into the chat input (one-tap opener / beat reply). */
  onUseAnswer: (answer: string) => void;
  /** Navigate to where the user can write/edit their saved answer. */
  onWriteAnswer: () => void;
  /** "opener" (new chat) tweaks the heading vs. "beat" (existing chat). */
  variant: 'opener' | 'beat';
}

export function ConversationPromptCard({
  question,
  savedAnswer,
  onUseAnswer,
  onWriteAnswer,
  variant,
}: Props) {
  const heading = variant === 'opener' ? 'BREAK THE ICE' : 'THIS WEEK';
  const hasAnswer = !!savedAnswer && savedAnswer.trim().length > 0;

  return (
    <View style={styles.card}>
      <Text style={styles.heading}>{heading}</Text>
      <Text style={styles.question}>{question}</Text>
      {hasAnswer ? (
        <Pressable style={styles.cta} onPress={() => onUseAnswer(savedAnswer!)}>
          <Text style={styles.ctaText}>Use my answer</Text>
        </Pressable>
      ) : (
        <Pressable style={styles.ctaGhost} onPress={onWriteAnswer}>
          <Text style={styles.ctaGhostText}>Write your answer</Text>
        </Pressable>
      )}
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
  heading: { ...Type.micro(), color: Colors.accent, letterSpacing: 1 },
  question: { ...Type.body(15), color: Colors.ink },
  cta: {
    alignSelf: 'flex-start',
    backgroundColor: Colors.ink,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 8,
    borderRadius: Radius.button,
    marginTop: 4,
  },
  ctaText: { ...Type.label(), fontSize: 13, color: Colors.surface },
  ctaGhost: {
    alignSelf: 'flex-start',
    paddingVertical: 6,
    marginTop: 2,
  },
  ctaGhostText: { ...Type.label(), fontSize: 13, color: Colors.accent },
});
