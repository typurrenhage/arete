import { useCallback, useState } from 'react';
import type { Match, User } from '@/src/models/types';
import { MatchingConfig } from '@/src/constants/config';
import { useServices } from '@/src/services/ServicesContext';

export function useDiscover() {
  const { matching, currentUser } = useServices();
  const [candidates, setCandidates] = useState<User[]>([]);
  const [index, setIndex] = useState(0);
  const [weekly, setWeekly] = useState(currentUser?.weeklyMatchCount ?? 0);
  const [pendingCount, setPendingCount] = useState(0);
  const [newMatch, setNewMatch] = useState<Match | null>(null);
  const [loading, setLoading] = useState(false);

  // Refresh fetches the candidate list and resets the deck. Called on tab focus by the
  // Discover screen, and by the "Show me again" button in the empty state.
  const refresh = useCallback(async () => {
    if (!currentUser) return;
    setLoading(true);
    setWeekly(currentUser.weeklyMatchCount);
    try {
      const c = await matching.fetchCandidates(currentUser);
      setCandidates(c);
      setIndex(0);
      const n = await matching.getPendingLikeCount(currentUser.id);
      setPendingCount(n);
    } catch {}
    setLoading(false);
  }, [currentUser, matching]);

  const refreshPendingCount = async () => {
    if (!currentUser) return;
    try {
      const n = await matching.getPendingLikeCount(currentUser.id);
      setPendingCount(n);
    } catch {}
  };

  const isAtLimit = weekly >= MatchingConfig.weeklyLimit;
  const isDeckEmpty = !loading && index >= candidates.length;

  const swipeRight = async () => {
    if (!currentUser || index >= candidates.length) return;
    const candidate = candidates[index];
    setIndex(index + 1);
    const match = await matching.swipeRight(candidate.id, currentUser.id);
    if (match) {
      setNewMatch(match);
      setWeekly((w) => w + 1);
    }
    refreshPendingCount();
  };

  const swipeLeft = async () => {
    if (!currentUser || index >= candidates.length) return;
    const candidate = candidates[index];
    setIndex(index + 1);
    await matching.swipeLeft(candidate.id, currentUser.id);
    refreshPendingCount();
  };

  return {
    candidates,
    index,
    weekly,
    pendingCount,
    newMatch,
    loading,
    isAtLimit,
    isDeckEmpty,
    refresh,
    swipeRight,
    swipeLeft,
    dismissMatch: () => setNewMatch(null),
  };
}
