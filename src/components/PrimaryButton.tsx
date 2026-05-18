import { Pressable, StyleSheet, Text } from 'react-native';
import { Colors, Radius, Type } from '@/src/constants/theme';

interface Props {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  variant?: 'filled' | 'outlined';
}

export function PrimaryButton({
  title,
  onPress,
  disabled = false,
  variant = 'filled',
}: Props) {
  const isOutlined = variant === 'outlined';
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.base,
        isOutlined
          ? styles.outlined
          : disabled
          ? styles.filledDisabled
          : styles.filled,
        pressed && !disabled && { opacity: 0.8 },
      ]}>
      <Text
        style={[
          styles.label,
          { color: isOutlined ? Colors.accent : '#FFFFFF' },
        ]}>
        {title}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    height: 56,
    borderRadius: Radius.button,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filled: { backgroundColor: Colors.accent },
  filledDisabled: { backgroundColor: Colors.textSecondary },
  outlined: {
    backgroundColor: 'transparent',
    borderWidth: 1.5,
    borderColor: Colors.accent,
  },
  label: { ...Type.label() },
});
