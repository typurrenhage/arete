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
      tags: user.tags,
      photo_urls: user.profileImageURLs,
      weekly_match_count: user.weeklyMatchCount,
      is_active: user.isActive,
      saved_answer: user.savedAnswer,
      saved_answer_question_id: user.savedAnswerQuestionID,
      updated_at: new Date().toISOString(),
    });
    if (error) throw error;
    this.current = user;
  }

  async updateSavedAnswer(userID: string, answer: string, questionID: string): Promise<void> {
    const { error } = await supabase
      .from('profiles')
      .update({
        saved_answer: answer,
        saved_answer_question_id: questionID,
        updated_at: new Date().toISOString(),
      })
      .eq('id', userID);
    if (error) throw error;
    if (this.current && this.current.id === userID) {
      this.current = { ...this.current, savedAnswer: answer, savedAnswerQuestionID: questionID };
    }
  }

  async deleteAccount(): Promise<void> {
    const user = this.current;
    if (!user) {
      throw new Error('No current user to delete');
    }

    // Step 1: delete storage objects owned by this user. RLS lets users delete their
    // own folder, so this works while the session is still valid.
    const { data: files } = await supabase.storage
      .from('profile-photos')
      .list(user.id);
    if (files && files.length > 0) {
      const paths = files.map((f) => `${user.id}/${f.name}`);
      await supabase.storage.from('profile-photos').remove(paths);
    }

    // Step 2: call the RPC which deletes profile (cascades) and auth.users row.
    const { error } = await supabase.rpc('delete_my_account');
    if (error) throw error;

    // Step 3: clear local state. Use scope: 'local' to skip the server-side revoke
    // (the user's auth row no longer exists, so revoke would 401).
    this.current = null;
    await supabase.auth.signOut({ scope: 'local' });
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
    tags: row.tags ?? [],
    profileImageURLs: row.photo_urls ?? [],
    weeklyMatchCount: row.weekly_match_count,
    matchedUserIDs: [],
    passedUserIDs: [],
    isActive: row.is_active,
    savedAnswer: row.saved_answer ?? null,
    savedAnswerQuestionID: row.saved_answer_question_id ?? null,
  };
}
