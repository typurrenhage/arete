import { Image, StyleSheet, Text, View } from 'react-native';
import { Colors } from '@/src/constants/theme';

interface Props {
  name: string;
  size?: number;
  imageURL?: string | null;
}

export function Avatar({ name, size = 44, imageURL }: Props) {
  if (imageURL) {
    return (
      <Image
        source={{ uri: imageURL }}
        style={{ width: size, height: size, borderRadius: size / 2 }}
      />
    );
  }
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
    backgroundColor: 'rgba(255, 106, 26, 0.10)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  initial: { color: Colors.accent, fontWeight: '700' },
});
