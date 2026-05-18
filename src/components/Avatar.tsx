import { StyleSheet, Text, View } from 'react-native';
import { Colors } from '@/src/constants/theme';

interface Props {
  name: string;
  size?: number;
}

export function Avatar({ name, size = 44 }: Props) {
  return (
    <View
      style={[
        styles.wrap,
        { width: size, height: size, borderRadius: size / 2 },
      ]}>
      <Text style={[styles.initial, { fontSize: size * 0.4 }]}>
        {name.charAt(0).toUpperCase()}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    backgroundColor: 'rgba(108, 99, 255, 0.25)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  initial: { color: Colors.accent, fontWeight: '700' },
});
