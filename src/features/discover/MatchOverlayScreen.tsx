import { useEffect, useRef } from 'react';
import * as Haptics from 'expo-haptics';
import { Animated, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { FlowWrap } from '@/src/components/FlowWrap';
import { TagChip } from '@/src/components/TagChip';
import { MatchingConfig } from '@/src/constants/config';
import { Colors, Radius, Spacing, Type } from '@/src/constants/theme';
import type { Match, User } from '@/src/models/types';

interface Props {
  match: Match;
  currentUser: User;
  partner: User;
  resetDayLabel: string;
  onUnlock: () => void;
  onDismiss: () => void;
}

export function MatchOverlayScreen({ match, currentUser, partner, resetDayLabel, onUnlock, onDismiss }: Props) {
  const scale = useRef(new Animated.Value(0.6)).current;
  const opacity = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    Animated.parallel([
      Animated.spring(scale, { toValue: 1, damping: 9, stiffness: 140, useNativeDriver: true }),
      Animated.timing(opacity, { toValue: 1, duration: 280, useNativeDriver: true }),
    ]).start();
  }, [opacity, scale]);
  const myTags = new Set(currentUser.tags);
  const sharedTags = partner.tags.filter((t) => myTags.has(t));
  const weeklyCount = currentUser.weeklyMatchCount;
  const total = MatchingConfig.weeklyLimit;

  return (
    <SafeAreaView style={styles.root}>
      <View style={styles.center}>
        <Animated.View style={[styles.disk, { transform: [{ scale }], opacity }]}>
          <Text style={styles.diskAlpha}>α</Text>
        </Animated.View>

        <Text style={styles.headline}>You connected.</Text>
        <Text style={styles.subline} numberOfLines={2}>
          {partner.name} also expressed interest in connecting.
        </Text>

        {sharedTags.length > 0 && (
          <View style={styles.commonBlock}>
            <Text style={styles.commonLabel}>IN COMMON</Text>
            <FlowWrap spacing={6}>
              {sharedTags.map((t) => (
                <TagChip key={t} tag={t} shared />
              ))}
            </FlowWrap>
          </View>
        )}

        <View style={styles.capPill}>
          <Text style={styles.capPillText}>
            <Text style={styles.capPillCount}>{weeklyCount} of {total}</Text>
            <Text> this week · Resets {resetDayLabel}</Text>
          </Text>
        </View>

        <Pressable style={styles.primaryCta} onPress={onUnlock}>
          <Text style={styles.primaryAlpha}>α</Text>
          <Text style={styles.primaryCtaText}>Unlock the chat</Text>
        </Pressable>

        <Pressable onPress={onDismiss} hitSlop={8}>
          <Text style={styles.secondaryCta}>Keep browsing</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: Spacing.md, gap: Spacing.sm },
  disk: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: Colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.xs,
  },
  diskAlpha: {
    color: Colors.surface,
    fontFamily: Platform.select({ ios: 'Times New Roman', android: 'serif', default: 'serif' }),
    fontStyle: 'italic',
    fontWeight: '700',
    fontSize: 40,
  },
  headline: { ...Type.headline(28), color: Colors.ink, textAlign: 'center' },
  subline: {
    ...Type.body(16),
    color: Colors.inkSoft,
    textAlign: 'center',
    maxWidth: 280,
  },
  commonBlock: { alignItems: 'center', gap: Spacing.xs, marginTop: Spacing.xs },
  commonLabel: { ...Type.micro(), color: Colors.inkSoft, letterSpacing: 1 },
  capPill: {
    backgroundColor: Colors.surface,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 10,
    borderRadius: 999,
    marginTop: Spacing.xs,
  },
  capPillText: { ...Type.body(14), color: Colors.inkSoft, textAlign: 'center' },
  capPillCount: { color: Colors.accent, fontWeight: '700' },
  primaryCta: {
    width: '100%',
    flexDirection: 'row',
    backgroundColor: Colors.ink,
    paddingVertical: 16,
    borderRadius: Radius.button,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
    marginTop: Spacing.sm,
  },
  primaryAlpha: {
    color: Colors.accent,
    fontFamily: Platform.select({ ios: 'Times New Roman', android: 'serif', default: 'serif' }),
    fontStyle: 'italic',
    fontWeight: '700',
    fontSize: 22,
  },
  primaryCtaText: { ...Type.label(), fontSize: 16, color: Colors.surface },
  secondaryCta: { ...Type.body(14), color: Colors.accent, marginTop: Spacing.xs },
});
