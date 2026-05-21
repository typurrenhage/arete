import { StyleSheet } from 'react-native';

export const Colors = {
  background: '#F8F5EF',
  surface: '#FFFFFF',
  surface2: '#F1ECE3',
  accent: '#FF6A1A',
  ink: '#1A1614',
  inkSoft: '#6B645C',
  success: '#2E7A4F',
  warning: '#B8551A',
  divider: 'rgba(26, 22, 20, 0.08)',
} as const;

export const Spacing = {
  xs: 8,
  sm: 16,
  md: 24,
  lg: 32,
  xl: 48,
} as const;

export const Radius = {
  card: 12,
  button: 10,
  chip: 6,
  input: 8,
} as const;

export const Shadow = {
  card: {
    shadowColor: '#2A1F14',
    shadowOpacity: 0.06,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
} as const;

export const Type = {
  headline: (size = 28) => ({
    fontFamily: 'Geist_700Bold',
    fontSize: size,
    fontWeight: '700' as const,
    letterSpacing: -0.5,
  }),
  body: (size = 16) => ({
    fontFamily: 'Geist_400Regular',
    fontSize: size,
    fontWeight: '400' as const,
  }),
  micro: () => ({
    fontFamily: 'Geist_400Regular',
    fontSize: 12,
    fontWeight: '400' as const,
  }),
  label: () => ({
    fontFamily: 'Geist_500Medium',
    fontSize: 14,
    fontWeight: '600' as const,
  }),
  mono: (size = 28) => ({
    fontFamily: 'GeistMono_400Regular',
    fontSize: size,
    fontWeight: '400' as const,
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
