import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Colors, Radius, Type } from '@/src/constants/theme';

interface Props {
  tag: string;
  onRemove?: () => void;
  shared?: boolean;
  onDark?: boolean;
}

export function TagChip({ tag, onRemove, shared = false, onDark = false }: Props) {
  const containerStyle = [
    styles.chip,
    !shared && !onDark && styles.chipOutlineLight,
    !shared && onDark && styles.chipOutlineDark,
    shared && styles.chipShared,
  ];
  const textStyle = [
    styles.tag,
    onDark && styles.tagOnDark,
    shared && styles.tagShared,
  ];

  return (
    <View style={containerStyle}>
      <Text style={textStyle}>{tag}</Text>
      {onRemove && (
        <Pressable onPress={onRemove} hitSlop={6} style={styles.removeBtn}>
          <Text style={[styles.removeTxt, onDark && { color: 'rgba(255,255,255,0.85)' }]}>×</Text>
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
    borderRadius: Radius.chip,
    borderWidth: 1,
    gap: 4,
  },
  chipOutlineLight: {
    backgroundColor: 'transparent',
    borderColor: Colors.ink,
  },
  chipOutlineDark: {
    backgroundColor: 'transparent',
    borderColor: 'rgba(255,255,255,0.6)',
  },
  chipShared: {
    backgroundColor: Colors.accent,
    borderColor: Colors.accent,
  },
  tag: { ...Type.micro(), color: Colors.ink },
  tagOnDark: { color: Colors.surface },
  tagShared: { color: Colors.surface },
  removeBtn: { marginLeft: 2 },
  removeTxt: { color: Colors.inkSoft, fontSize: 14, fontWeight: '700' },
});
