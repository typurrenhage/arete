import type { User } from '@/src/models/types';
import type { ModerationService } from './types';
import { rowToUser } from './supabaseAuth';
import { supabase } from './supabase';

export class SupabaseModeration implements ModerationService {
  async blockUser(targetID: string): Promise<void> {
    const { error } = await supabase.rpc('block_user', { target: targetID });
    if (error) throw error;
  }

  async unblockUser(targetID: string): Promise<void> {
    // Uses an RPC so we can also clean up old swipes between the two parties — gives a
    // clean slate for re-matching. Direct DELETE on blocks wouldn't be able to touch swipes
    // (no DELETE policy for users on swipes by design).
    const { error } = await supabase.rpc('unblock_user', { target: targetID });
    if (error) throw error;
  }

  async fetchBlockedUserIDs(): Promise<string[]> {
    // RLS returns: my outgoing blocks + blocks where I am the blocked party.
    const { data, error } = await supabase
      .from('blocks')
      .select('blocker_id, blocked_id');
    if (error) throw error;
    if (!data) return [];

    const { data: session } = await supabase.auth.getSession();
    const me = session.session?.user?.id;
    if (!me) return [];

    const ids = new Set<string>();
    for (const row of data) {
      if (row.blocker_id === me) ids.add(row.blocked_id);
      if (row.blocked_id === me) ids.add(row.blocker_id);
    }
    return [...ids];
  }

  async fetchMyBlocks(): Promise<User[]> {
    const { data: session } = await supabase.auth.getSession();
    const me = session.session?.user?.id;
    if (!me) return [];

    // Join blocks → profiles to get full user data for each user I blocked.
    const { data, error } = await supabase
      .from('blocks')
      .select('blocked_id, profiles!blocks_blocked_id_fkey(*)')
      .eq('blocker_id', me)
      .order('created_at', { ascending: false });
    if (error) throw error;
    if (!data) return [];

    return data
      .map((row: any) => (row.profiles ? rowToUser(row.profiles) : null))
      .filter((u): u is User => u !== null);
  }

  async reportUser(
    targetID: string,
    category: 'spam' | 'inappropriate' | 'harassment' | 'fake' | 'other',
    text: string,
  ): Promise<void> {
    const { data: session } = await supabase.auth.getSession();
    const me = session.session?.user?.id;
    if (!me) throw new Error('Not signed in');
    const { error } = await supabase.from('reports').insert({
      reporter_id: me,
      reported_id: targetID,
      reason_category: category,
      reason_text: text,
    });
    if (error) throw error;
  }
}
