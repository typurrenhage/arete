import { useEffect, useState } from 'react';
import type { Match, User } from '@/src/models/types';
import { MatchingConfig } from '@/src/constants/config';
import { random3Prompts } from '@/src/constants/prompts';
import { useServices } from '@/src/services/ServicesContext';

export function useDiscover() {
  const { matching, currentUser, createConversationForMatch } = useServices();
  const [candidates, setCandidates] = useState<User[]>([]);
  const [index, setIndex] = useState(0);
  const [weekly, setWeekly] = useState(currentUser?.weeklyMatchCount ?? 0);
  const [pendingCount, setPendingCount] = useState(0);
  const [newMatch, setNewMatch] = useState<Match | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!currentUser) return;
    setLoading(true);
    setWeekly(currentUser.weeklyMatchCount);
    matching.fetchCandidates(currentUser).then((c) => {
      setCandidates(c);
      setLoading(false);
    });
    setPendingCount(matching.getPendingLikeCount(currentUser.id));
  }, [currentUser, matching]);

  const isAtLimit = weekly >= MatchingConfig.weeklyLimit;
  const isDeckEmpty = !loading && index >= candidates.length;

  const swipeRight = async () => {
    if (!currentUser || index >= candidates.length) return;
    const candidate = candidates[index];
    setIndex(index + 1);

    // swipeRight is a no-op when self is at cap (service returns null without recording).
    // When candidate is at cap, the swipe is queued but no match is created.
    // weekly only increments on confirmed mutual match.
    const match = await matching.swipeRight(candidate.id, currentUser.id);
    if (match) {
      createConversationForMatch(match.userIDs, match.conversationID, random3Prompts());
      setNewMatch(match);
      setWeekly((w) => w + 1);
    }
    setPendingCount(matching.getPendingLikeCount(currentUser.id));
  };

  const swipeLeft = async () => {
    if (!currentUser || index >= candidates.length) return;
    const candidate = candidates[index];
    setIndex(index + 1);
    await matching.swipeLeft(candidate.id, currentUser.id);
    setPendingCount(matching.getPendingLikeCount(currentUser.id));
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
    swipeRight,
    swipeLeft,
    dismissMatch: () => setNewMatch(null),
  };
}
