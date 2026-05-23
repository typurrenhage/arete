import { useState } from 'react';
import { useServices } from '@/src/services/ServicesContext';

export function useUnlock(matchID: string) {
  const { matching, currentUser, standingQuestion, auth, setCurrentUser, refreshUnseenMatches, consumeUnseenMatch } = useServices();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (answer: string): Promise<{ conversationID: string } | null> => {
    if (!currentUser) return null;
    setSubmitting(true);
    setError(null);
    try {
      const updated = await matching.submitUnlockAnswer(matchID, currentUser.id, answer);

      // If the saved profile answer changed, persist it to the profile too.
      if (standingQuestion && answer !== currentUser.savedAnswer) {
        await auth.updateSavedAnswer(currentUser.id, answer, standingQuestion.id);
        setCurrentUser({
          ...currentUser,
          savedAnswer: answer,
          savedAnswerQuestionID: standingQuestion.id,
        });
      }

      consumeUnseenMatch(updated.id);
      await refreshUnseenMatches();
      return { conversationID: updated.conversationID };
    } catch (e: any) {
      setError(e?.message ?? 'Could not send your answer.');
      return null;
    } finally {
      setSubmitting(false);
    }
  };

  return { submit, submitting, error };
}
