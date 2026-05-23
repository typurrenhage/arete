import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo } from 'react';
import { Text, View } from 'react-native';
import { Colors, Type } from '@/src/constants/theme';
import { MatchOverlayScreen } from '@/src/features/discover/MatchOverlayScreen';
import { useServices } from '@/src/services/ServicesContext';

const RESET_DAY_LABEL = 'Wed';

export default function MatchOverlayRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { unseenMatches, consumeUnseenMatch, allUsers, currentUser, matching } = useServices();

  const match = useMemo(() => unseenMatches.find((m) => m.id === id) ?? null, [unseenMatches, id]);
  const partner = useMemo(() => {
    if (!match || !currentUser) return null;
    const partnerID = match.userIDs.find((u) => u !== currentUser.id) ?? null;
    return partnerID ? allUsers.find((u) => u.id === partnerID) ?? null : null;
  }, [match, currentUser, allUsers]);

  // If the match isn't in the queue any more (e.g., user navigated back here),
  // dismiss cleanly.
  useEffect(() => {
    if (!match) router.back();
  }, [match, router]);

  if (!match || !currentUser || !partner) {
    return (
      <View style={{ flex: 1, backgroundColor: Colors.background, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={Type.body()}>Loading…</Text>
      </View>
    );
  }

  const dismiss = async () => {
    try {
      await matching.markMatchSeen(match.id, currentUser.id);
    } finally {
      consumeUnseenMatch(match.id);
      router.back();
    }
  };

  const goUnlock = () => {
    router.push(`/match/${match.id}/unlock` as never);
  };

  return (
    <MatchOverlayScreen
      match={match}
      currentUser={currentUser}
      partner={partner}
      resetDayLabel={RESET_DAY_LABEL}
      onUnlock={goUnlock}
      onDismiss={dismiss}
    />
  );
}
