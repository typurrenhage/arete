import { useCallback, useState } from 'react';
import type { User } from '@/src/models/types';
import { MatchingConfig } from '@/src/constants/config';
import { useServices } from '@/src/services/ServicesContext';

export function useDiscover() {
  const { matching, currentUser, refreshUnseenMatches } = useServices();
  const [candidates, setCandidates] = useState<User[]>([]);
  const [index, setIndex] = useState(0);
  const [weekly, setWeekly] = useState(currentUser?.weeklyMatchCount ?? 0);
  const [pendingCount, setPendingCount] = useState(0);
  const [loading, setLoading] = useState(false);
  // The name shown in the "Sent to X" ack line. Cleared by the screen after ~1.5s.
  const [ackName, setAckName] = useState<string | null>(null);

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
    setAckName(candidate.name);
    setIndex(index + 1);
    const match = await matching.swipeRight(candidate.id, currentUser.id);
    if (match) {
      setWeekly((w) => w + 1);
      // Match is server-side; let the deferred overlay handle the celebration on
      // next app foreground. Refresh the unseen queue so the overlay shows
      // immediately on next foreground if user backgrounds the app right now.
      refreshUnseenMatches();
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

  const clearAck = () => setAckName(null);

  return {
    candidates,
    index,
    weekly,
    pendingCount,
    loading,
    isAtLimit,
    isDeckEmpty,
    ackName,
    refresh,
    swipeRight,
    swipeLeft,
    clearAck,
  };
}
