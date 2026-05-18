import React from 'react';
import { StyleSheet, View } from 'react-native';

interface Props {
  children: React.ReactNode;
  spacing?: number;
}

// Simple horizontal wrap using flex-wrap. Each child wraps to a new line
// when it overflows the container width.
export function FlowWrap({ children, spacing = 8 }: Props) {
  const items = React.Children.toArray(children);
  return (
    <View style={[styles.wrap, { gap: spacing }]}>
      {items.map((child, i) => (
        <View key={i}>{child}</View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
});
