import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Colors, Radius, Type } from '@/src/constants/theme';

interface Props {
  tag: string;
  onRemove?: () => void;
  shared?: boolean;
}

export function TagChip({ tag, onRemove, shared = false }: Props) {
  return (
    <View style={[styles.chip, shared && styles.chipShared]}>
      <Text style={[styles.tag, shared && styles.tagShared]}>{tag}</Text>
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
    backgroundColor: Colors.surface2,
    borderRadius: Radius.chip,
    gap: 4,
  },
  chipShared: {
    backgroundColor: 'rgba(255, 106, 26, 0.10)',
  },
  tag: { ...Type.micro(), color: Colors.ink },
  tagShared: { color: Colors.warning },
  removeBtn: { marginLeft: 2 },
  removeTxt: { color: Colors.inkSoft, fontSize: 14, fontWeight: '700' },
});
