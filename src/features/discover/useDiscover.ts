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
  const [newMatch, setNewMatch] = useState<Match | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!currentUser) return;
    setLoading(true);
    matching.fetchCandidates(currentUser).then((c) => {
      setCandidates(c);
      setLoading(false);
    });
  }, [currentUser, matching]);

  const isAtLimit = weekly >= MatchingConfig.weeklyLimit;
  const isDeckEmpty = !loading && index >= candidates.length;

  const swipeRight = async () => {
    if (!currentUser || index >= candidates.length) return;
    const candidate = candidates[index];
    setIndex(index + 1);
    setWeekly((w) => w + 1);
    const match = await matching.swipeRight(candidate.id, currentUser.id);
    if (match) {
      createConversationForMatch(match.userIDs, match.conversationID, random3Prompts());
      setNewMatch(match);
    }
  };

  const swipeLeft = async () => {
    if (!currentUser || index >= candidates.length) return;
    const candidate = candidates[index];
    setIndex(index + 1);
    await matching.swipeLeft(candidate.id, currentUser.id);
  };

  return {
    candidates, index, weekly, newMatch, loading,
    isAtLimit, isDeckEmpty,
    swipeRight, swipeLeft,
    dismissMatch: () => setNewMatch(null),
  };
}
