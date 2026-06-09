import type { Match, User } from '@/src/models/types';
import type { MatchingService } from './types';
import { rowToUser } from './supabaseAuth';
import { supabase } from './supabase';

export class SupabaseMatching implements MatchingService {
  async registerCurrentUser(_user: User): Promise<void> {
    return;
  }

  async fetchCandidates(forUser: User): Promise<User[]> {
    const [profilesRes, swipesRes, blocksRes] = await Promise.all([
      supabase.from('profiles').select('*').eq('is_active', true).neq('id', forUser.id),
      supabase
        .from('swipes')
        .select('target_id')
        .eq('swiper_id', forUser.id)
        .eq('action', 'like'),
      supabase.from('blocks').select('blocker_id, blocked_id'),
    ]);

    if (profilesRes.error) throw profilesRes.error;
    if (swipesRes.error) throw swipesRes.error;
    if (blocksRes.error) throw blocksRes.error;

    const profiles = profilesRes.data ?? [];
    const liked = new Set((swipesRes.data ?? []).map((s) => s.target_id));

    const blockedIDs = new Set<string>();
    for (const row of blocksRes.data ?? []) {
      if (row.blocker_id === forUser.id) blockedIDs.add(row.blocked_id);
      if (row.blocked_id === forUser.id) blockedIDs.add(row.blocker_id);
    }

    const candidates = profiles
      .filter((p) => !liked.has(p.id) && !blockedIDs.has(p.id))
      .map(rowToUser);

    candidates.sort((a, b) => score(b, forUser) - score(a, forUser));
    return candidates;
  }

  async connect(candidateID: string, _currentUserID: string): Promise<Match | null> {
    const { data, error } = await supabase.rpc('swipe_right', { target: candidateID });
    if (error) throw error;
    if (!data || !data.match) return null;
    return rowToMatch(data.match);
  }

  async pass(candidateID: string, _currentUserID: string): Promise<void> {
    const { error } = await supabase.rpc('swipe_left', { target: candidateID });
    if (error) throw error;
  }

  async getPendingLikeCount(userID: string): Promise<number> {
    const { data, error } = await supabase.rpc('pending_like_count', { for_user: userID });
    if (error) throw error;
    return typeof data === 'number' ? data : 0;
  }

  async getUnseenMatches(userID: string): Promise<Match[]> {
    const { data, error } = await supabase
      .from('matches')
      .select('*')
      .or(`and(user_a_id.eq.${userID},user_a_seen_at.is.null),and(user_b_id.eq.${userID},user_b_seen_at.is.null)`)
      .order('created_at', { ascending: true });
    if (error) throw error;
    return (data ?? []).map(rowToMatch);
  }

  async markMatchSeen(matchID: string, userID: string): Promise<void> {
    const { data: match, error: readErr } = await supabase
      .from('matches')
      .select('user_a_id, user_b_id')
      .eq('id', matchID)
      .single();
    if (readErr) throw readErr;
    const col = match.user_a_id === userID ? 'user_a_seen_at' : 'user_b_seen_at';
    const { error } = await supabase
      .from('matches')
      .update({ [col]: new Date().toISOString() })
      .eq('id', matchID);
    if (error) throw error;
  }

  async submitUnlockAnswer(matchID: string, userID: string, answer: string): Promise<Match> {
    const { data: match, error: readErr } = await supabase
      .from('matches')
      .select('user_a_id, user_b_id, user_a_seen_at, user_b_seen_at')
      .eq('id', matchID)
      .single();
    if (readErr) throw readErr;

    const isA = match.user_a_id === userID;
    const answerCol = isA ? 'user_a_unlock_answer' : 'user_b_unlock_answer';
    const seenCol = isA ? 'user_a_seen_at' : 'user_b_seen_at';
    const currentSeen = isA ? match.user_a_seen_at : match.user_b_seen_at;

    const patch: Record<string, any> = { [answerCol]: answer };
    if (!currentSeen) patch[seenCol] = new Date().toISOString();

    const { data, error } = await supabase
      .from('matches')
      .update(patch)
      .eq('id', matchID)
      .select()
      .single();
    if (error) throw error;
    return rowToMatch(data);
  }

  async fetchMatchByConversation(conversationID: string): Promise<Match | null> {
    const { data, error } = await supabase
      .from('matches')
      .select('*')
      .eq('conversation_id', conversationID)
      .maybeSingle();
    if (error) throw error;
    if (!data) return null;
    return rowToMatch(data);
  }

  async setMeetIntent(matchID: string, userID: string): Promise<Match> {
    const { data: match, error: readErr } = await supabase
      .from('matches')
      .select('user_a_id, user_b_id')
      .eq('id', matchID)
      .single();
    if (readErr) throw readErr;
    const col = match.user_a_id === userID ? 'user_a_meet_at' : 'user_b_meet_at';
    const { data, error } = await supabase
      .from('matches')
      .update({ [col]: new Date().toISOString() })
      .eq('id', matchID)
      .select()
      .single();
    if (error) throw error;
    return rowToMatch(data);
  }

  subscribeToMatch(conversationID: string, onChange: () => void): () => void {
    const channel = supabase
      .channel(`match:${conversationID}`)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'matches',
          filter: `conversation_id=eq.${conversationID}`,
        },
        () => onChange(),
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }
}

function score(candidate: User, current: User): number {
  const shared = candidate.tags.filter((t) => current.tags.includes(t)).length;
  return shared * 10;
}

export function rowToMatch(row: any): Match {
  return {
    id: row.id,
    userIDs: [row.user_a_id, row.user_b_id],
    createdAt: new Date(row.created_at).getTime(),
    conversationID: row.conversation_id,
    unlockAnswers: {
      [row.user_a_id]: row.user_a_unlock_answer ?? null,
      [row.user_b_id]: row.user_b_unlock_answer ?? null,
    },
    seenAt: {
      [row.user_a_id]: row.user_a_seen_at ? new Date(row.user_a_seen_at).getTime() : null,
      [row.user_b_id]: row.user_b_seen_at ? new Date(row.user_b_seen_at).getTime() : null,
    },
    meetIntents: {
      [row.user_a_id]: row.user_a_meet_at ? new Date(row.user_a_meet_at).getTime() : null,
      [row.user_b_id]: row.user_b_meet_at ? new Date(row.user_b_meet_at).getTime() : null,
    },
  };
}
