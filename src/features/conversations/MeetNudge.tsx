import { Video, X } from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Colors, Radius, Spacing, Type } from '@/src/constants/theme';

interface Props {
  onDismiss: () => void;
}

export function MeetNudge({ onDismiss }: Props) {
  return (
    <View style={styles.card}>
      <Video color={Colors.accent} size={20} strokeWidth={1.75} />
      <Text style={styles.body}>Been chatting a few days — schedule a call?</Text>
      <Pressable
        onPress={onDismiss}
        hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
        accessibilityLabel="Dismiss schedule-a-call suggestion">
        <X color={Colors.inkSoft} size={18} strokeWidth={1.75} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    backgroundColor: Colors.surface2,
    borderRadius: Radius.card,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 10,
    marginHorizontal: Spacing.sm,
    marginBottom: Spacing.xs,
  },
  body: {
    ...Type.body(14),
    color: Colors.ink,
    flex: 1,
  },
});
