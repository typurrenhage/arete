import { StyleSheet } from 'react-native';

export const Colors = {
  background: '#0A0A0A',
  surface: '#141414',
  surface2: '#1E1E1E',
  accent: '#6C63FF',
  accentSecondary: '#FF6584',
  success: '#43D9A2',
  textPrimary: '#FFFFFF',
  textSecondary: '#8A8A8A',
  tagBackground: '#2A2A2A',
  tagText: '#E0E0E0',
} as const;

export const Spacing = {
  xs: 8,
  sm: 16,
  md: 24,
  lg: 32,
  xl: 48,
} as const;

export const Radius = {
  card: 20,
  button: 14,
  chip: 8,
  input: 12,
} as const;

export const Type = {
  headline: (size = 28) => ({
    fontSize: size,
    fontWeight: '700' as const,
  }),
  body: (size = 16) => ({
    fontSize: size,
    fontWeight: '400' as const,
  }),
  micro: () => ({
    fontSize: 12,
    fontWeight: '400' as const,
  }),
  label: () => ({
    fontSize: 14,
    fontWeight: '600' as const,
  }),
};

export const screen = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  padded: {
    paddingHorizontal: Spacing.sm,
  },
});
