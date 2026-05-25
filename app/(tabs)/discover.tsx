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
import { DiscoverCard } from '@/src/features/discover/DiscoverCard';
import { MatchLimitView } from '@/src/features/discover/MatchLimitView';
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
    d.connect();
    if (ackTimer.current) clearTimeout(ackTimer.current);
    ackTimer.current = setTimeout(() => {
      setSentFlash(false);
      d.clearAck();
    }, 1500);
  };

  const handlePass = () => {
    Haptics.impactAsync();
    d.pass();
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
          <View style={styles.cardWrap}>
            {currentCandidate && <DiscoverCard user={currentCandidate} />}
          </View>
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
  cardWrap: { flex: 1, paddingHorizontal: 16 },
  empty: { ...Type.headline(22), color: Colors.ink },
  emptySub: {
    ...Type.body(),
    color: Colors.inkSoft,
    textAlign: 'center',
    marginTop: Spacing.sm,
  },
});
