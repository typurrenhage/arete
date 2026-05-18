import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Colors, Radius, Type } from '@/src/constants/theme';

interface Props {
  tag: string;
  onRemove?: () => void;
}

export function TagChip({ tag, onRemove }: Props) {
  return (
    <View style={styles.chip}>
      <Text style={styles.tag}>{tag}</Text>
      {onRemove && (
        <Pressable onPress={onRemove} hitSlop={6} style={styles.removeBtn}>
          <Text style={styles.removeTxt}>×</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: Colors.tagBackground,
    borderRadius: Radius.chip,
    gap: 4,
  },
  tag: { ...Type.micro(), color: Colors.tagText },
  removeBtn: { marginLeft: 2 },
  removeTxt: { color: Colors.textSecondary, fontSize: 14, fontWeight: '700' },
});
