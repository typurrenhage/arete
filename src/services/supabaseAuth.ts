import type { User } from '@/src/models/types';
import type { AuthService } from './types';
import { supabase } from './supabase';

export class SupabaseAuth implements AuthService {
  private current: User | null = null;

  setCurrentUser(user: User | null) {
    this.current = user;
  }

  getCurrentUser(): User | null {
    return this.current;
  }

  // Magic-link sign-in is handled in the sign-in screen via signInWithOtp + verifyOtp.
  // This method satisfies the interface; in practice the ServicesContext handles auth flow.
  async signIn(): Promise<User> {
    throw new Error('Use signInWithOtp / verifyOtp via the sign-in screen, not auth.signIn()');
  }

  async updateCurrentUser(user: User): Promise<void> {
    const { error } = await supabase.from('profiles').upsert({
      id: user.id,
      name: user.name,
      bio: user.bio,
      intent: user.intent,
      intent_category: user.intentCategory,
      tags: user.tags,
      photo_urls: user.profileImageURLs,
      weekly_match_count: user.weeklyMatchCount,
      is_active: user.isActive,
      updated_at: new Date().toISOString(),
    });
    if (error) throw error;
    this.current = user;
  }

  // Fetch the profile row for the given auth user id. Returns null if no profile yet
  // (user signed up but hasn't completed onboarding).
  async fetchProfile(userID: string): Promise<User | null> {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userID)
      .maybeSingle();
    if (error) throw error;
    if (!data) return null;
    return rowToUser(data);
  }
}

// Convert a DB row to the User model used by the app.
export function rowToUser(row: any): User {
  return {
    id: row.id,
    name: row.name,
    bio: row.bio,
    intent: row.intent,
    intentCategory: row.intent_category,
    tags: row.tags ?? [],
    profileImageURLs: row.photo_urls ?? [],
    weeklyMatchCount: row.weekly_match_count,
    matchedUserIDs: [],
    passedUserIDs: [],
    isActive: row.is_active,
  };
}
