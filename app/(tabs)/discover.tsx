import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { MatchingConfig } from '@/src/constants/config';
import { Colors, Spacing, Type } from '@/src/constants/theme';
import { PrimaryButton } from '@/src/components/PrimaryButton';
import { CapProgressHeader } from '@/src/features/discover/CapProgressHeader';
import { DiscoverActionBar } from '@/src/features/discover/DiscoverActionBar';
import { MatchLimitView } from '@/src/features/discover/MatchLimitView';
import { SwipeDeck } from '@/src/features/discover/SwipeDeck';
import { useDiscover } from '@/src/features/discover/useDiscover';

export default function DiscoverScreen() {
  const d = useDiscover();
  const [sentFlash, setSentFlash] = useState(false);
  const ackTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useFocusEffect(
    useCallback(() => {
      d.refresh();
    }, [d.refresh]),
  );

  useEffect(() => {
    return () => {
      if (ackTimer.current) clearTimeout(ackTimer.current);
    };
  }, []);

  const showLockedFullScreen = d.isAtLimit && d.isDeckEmpty;
  const currentCandidate = d.candidates[d.index];

  const handleConnect = () => {
    if (d.isAtLimit) return;
    Haptics.impactAsync();
    setSentFlash(true);
    d.swipeRight();
    if (ackTimer.current) clearTimeout(ackTimer.current);
    ackTimer.current = setTimeout(() => {
      setSentFlash(false);
      d.clearAck();
    }, 1500);
  };

  const handlePass = () => {
    Haptics.impactAsync();
    d.swipeLeft();
  };

  return (
    <SafeAreaView style={styles.root}>
      <CapProgressHeader
        remaining={Math.max(0, MatchingConfig.weeklyLimit - d.weekly)}
        total={MatchingConfig.weeklyLimit}
        resetDayLabel="Wed"
      />

      {d.loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={Colors.accent} />
        </View>
      ) : showLockedFullScreen ? (
        <MatchLimitView pendingCount={d.pendingCount} />
      ) : d.isDeckEmpty ? (
        <View style={styles.center}>
          <Text style={styles.empty}>You&apos;re all caught up</Text>
          <Text style={styles.emptySub}>
            You&apos;ve seen everyone available right now. Tap below to look again — you might want a second look at someone.
          </Text>
          <View style={{ height: Spacing.md }} />
          <PrimaryButton title="Show me again" onPress={d.refresh} />
        </View>
      ) : (
        <>
          <SwipeDeck
            candidates={d.candidates}
            currentIndex={d.index}
            onSwipeRight={handleConnect}
            onSwipeLeft={handlePass}
          />
          <DiscoverActionBar
            candidateName={currentCandidate?.name ?? ''}
            sent={sentFlash}
            ackName={d.ackName}
            disabled={d.isAtLimit}
            onPass={handlePass}
            onConnect={handleConnect}
          />
        </>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: Spacing.md },
  empty: { ...Type.headline(22), color: Colors.ink },
  emptySub: {
    ...Type.body(),
    color: Colors.inkSoft,
    textAlign: 'center',
    marginTop: Spacing.sm,
  },
});
