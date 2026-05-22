import { Platform, StyleSheet, Text, View } from 'react-native';
import { Colors, Spacing, Type } from '@/src/constants/theme';

interface Props {
  remaining: number;
  total: number;
  resetDayLabel: string;
}

export function CapProgressHeader({ remaining, total, resetDayLabel }: Props) {
  const atCap = remaining <= 0;
  const fillRatio = atCap ? 1 : Math.max(0, Math.min(1, remaining / total));
  const fillColor = atCap ? Colors.warning : Colors.accent;
  const label = atCap ? `Resets ${resetDayLabel}` : `${remaining} left this week`;

  return (
    <View style={styles.row}>
      <Text style={styles.wordmark}>
        <Text style={styles.wordmarkAlpha}>α</Text>
        <Text>rete</Text>
      </Text>
      <View style={styles.right}>
        <Text style={[styles.label, atCap && { color: Colors.warning }]}>{label}</Text>
        <View style={styles.track}>
          <View style={[styles.fill, { width: `${fillRatio * 100}%`, backgroundColor: fillColor }]} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.sm,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.xs,
  },
  wordmark: {
    ...Type.headline(20),
    color: Colors.ink,
    flex: 1,
  },
  wordmarkAlpha: {
    // Render the Greek alpha in a font whose alpha glyph is visually distinct
    // from Geist's Latin "a" (Geist's alpha, if present at all, looks identical
    // to its Latin a). Times has a clearly curved single-storey alpha.
    fontFamily: Platform.select({ ios: 'Times New Roman', android: 'serif', default: 'serif' }),
    fontStyle: 'italic',
    fontWeight: '700',
  },
  right: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  label: {
    ...Type.micro(),
    color: Colors.inkSoft,
  },
  track: {
    width: 80,
    height: 4,
    backgroundColor: Colors.surface2,
    borderRadius: 2,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: 2,
  },
});
