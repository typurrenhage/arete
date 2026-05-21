import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { Check, X, type LucideIcon } from 'lucide-react-native';
import { MatchingConfig } from '@/src/constants/config';
import { Colors, Radius, Spacing, Type } from '@/src/constants/theme';
import { PrimaryButton } from '@/src/components/PrimaryButton';
import { MatchLimitView } from '@/src/features/discover/MatchLimitView';
import { MatchSuccessOverlay } from '@/src/features/discover/MatchSuccessOverlay';
import { SwipeDeck } from '@/src/features/discover/SwipeDeck';
import { useDiscover } from '@/src/features/discover/useDiscover';
import { useServices } from '@/src/services/ServicesContext';

export default function DiscoverScreen() {
  const { currentUser, allUsers } = useServices();
  const d = useDiscover();

  // Refetch the deck every time the tab gains focus. Combined with the "only exclude
  // likes" filter, this means previously-passed users re-appear when the user returns
  // to Discover from another tab.
  useFocusEffect(
    useCallback(() => {
      d.refresh();
    }, [d.refresh]),
  );

  const showLockedFullScreen = d.isAtLimit && d.isDeckEmpty;
  const showCapBanner = d.isAtLimit && !d.isDeckEmpty;

  return (
    <SafeAreaView style={styles.root}>
      <View style={styles.header}>
        <Text style={styles.title}>Discover</Text>
        <Text style={styles.counter}>{d.weekly}/{MatchingConfig.weeklyLimit} matches</Text>
      </View>

      {showCapBanner && (
        <View style={styles.capBanner}>
          <Text style={styles.capBannerText}>
            {d.pendingCount > 0
              ? `${d.pendingCount} ${d.pendingCount === 1 ? 'person likes' : 'people like'} you — they’ll match when your week resets.`
              : "You're at the cap. New matches reset Wednesday."}
          </Text>
        </View>
      )}

      {d.loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={Colors.accent} />
        </View>
      ) : showLockedFullScreen ? (
        <MatchLimitView pendingCount={d.pendingCount} />
      ) : d.isDeckEmpty ? (
        <View style={styles.center}>
          <Text style={styles.empty}>You’re all caught up</Text>
          <Text style={styles.emptySub}>
            You’ve seen everyone available right now. Tap below to look again — you might want a second look at someone.
          </Text>
          <View style={{ height: Spacing.md }} />
          <PrimaryButton title="Show me again" onPress={d.refresh} />
        </View>
      ) : (
        <>
          <SwipeDeck
            candidates={d.candidates}
            currentIndex={d.index}
            onSwipeRight={d.swipeRight}
            onSwipeLeft={d.swipeLeft}
          />
          <View style={styles.actions}>
            <CircleBtn
              Icon={X}
              color={Colors.inkSoft}
              onPress={() => {
                Haptics.impactAsync();
                d.swipeLeft();
              }}
            />
            <CircleBtn
              Icon={Check}
              color={Colors.accent}
              disabled={d.isAtLimit}
              onPress={() => {
                if (d.isAtLimit) return;
                Haptics.impactAsync();
                d.swipeRight();
              }}
            />
          </View>
        </>
      )}

      {d.newMatch && currentUser && (
        <MatchSuccessOverlay
          match={d.newMatch}
          allUsers={allUsers}
          currentUserID={currentUser.id}
          onDismiss={d.dismissMatch}
        />
      )}
    </SafeAreaView>
  );
}

function CircleBtn({
  Icon,
  color,
  onPress,
  disabled = false,
}: {
  Icon: LucideIcon;
  color: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={[styles.circle, disabled && styles.circleDisabled]}>
      <Icon color={disabled ? Colors.inkSoft : color} size={28} strokeWidth={1.75} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.sm,
    paddingTop: Spacing.sm,
  },
  title: { ...Type.headline(24), color: Colors.ink, flex: 1 },
  counter: { ...Type.mono(14), color: Colors.inkSoft },
  capBanner: {
    backgroundColor: 'rgba(255, 106, 26, 0.10)',
    marginHorizontal: Spacing.sm,
    marginTop: Spacing.xs,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: Radius.chip,
  },
  capBannerText: { ...Type.micro(), color: Colors.warning, textAlign: 'center' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: Spacing.md },
  empty: { ...Type.headline(22), color: Colors.ink },
  emptySub: {
    ...Type.body(),
    color: Colors.inkSoft,
    textAlign: 'center',
    marginTop: Spacing.sm,
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: Spacing.lg,
    paddingBottom: Spacing.lg,
  },
  circle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: Colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#2A1F14',
    shadowOpacity: 0.06,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  circleDisabled: { opacity: 0.4 },
});
