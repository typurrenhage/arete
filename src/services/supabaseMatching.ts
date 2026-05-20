import type { Match, User } from '@/src/models/types';
import type { MatchingService } from './types';
import { rowToUser } from './supabaseAuth';
import { supabase } from './supabase';

export class SupabaseMatching implements MatchingService {
  async registerCurrentUser(_user: User): Promise<void> {
    // Profile creation is handled by SupabaseAuth.updateCurrentUser; this is a no-op shim.
    // The interface keeps this method so the rest of the app doesn't change.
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

    // Compute users blocked in either direction. RLS only returns blocks where I'm a party,
    // so the "other side" of each block is someone I should not see.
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

  async swipeRight(candidateID: string, _currentUserID: string): Promise<Match | null> {
    const { data, error } = await supabase.rpc('swipe_right', { target: candidateID });
    if (error) throw error;
    if (!data || !data.match) return null;
    const m = data.match;
    return {
      id: m.id,
      userIDs: [m.user_a_id, m.user_b_id],
      createdAt: new Date(m.created_at).getTime(),
      conversationID: m.conversation_id,
    };
  }

  async swipeLeft(candidateID: string, _currentUserID: string): Promise<void> {
    const { error } = await supabase.rpc('swipe_left', { target: candidateID });
    if (error) throw error;
  }

  async getPendingLikeCount(userID: string): Promise<number> {
    const { data, error } = await supabase.rpc('pending_like_count', { for_user: userID });
    if (error) throw error;
    return typeof data === 'number' ? data : 0;
  }
}

function score(candidate: User, current: User): number {
  const shared = candidate.tags.filter((t) => current.tags.includes(t)).length;
  let s = shared * 10;
  if (candidate.intentCategory === current.intentCategory) s += 5;
  return s;
}
