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
    // 1. All active profiles except the user.
    const { data: profiles, error: profErr } = await supabase
      .from('profiles')
      .select('*')
      .eq('is_active', true)
      .neq('id', forUser.id);
    if (profErr) throw profErr;
    if (!profiles) return [];

    // 2. Exclude only users the current user has right-swiped (action='like').
    // Passed users (action='pass') re-appear so the deck doesn't run dry; the user can
    // change their mind by right-swiping later, which upserts the existing swipe row.
    const { data: swipes, error: swipeErr } = await supabase
      .from('swipes')
      .select('target_id')
      .eq('swiper_id', forUser.id)
      .eq('action', 'like');
    if (swipeErr) throw swipeErr;

    const liked = new Set((swipes ?? []).map((s) => s.target_id));
    const candidates = profiles
      .filter((p) => !liked.has(p.id))
      .map(rowToUser);

    // 3. Sort client-side by tag-overlap score (+5 for matching intent category).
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
