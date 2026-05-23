import type { StandingQuestion } from '@/src/models/types';
import type { ContentService } from './types';
import { supabase } from './supabase';

export class SupabaseContent implements ContentService {
  async fetchActiveStandingQuestion(): Promise<StandingQuestion> {
    const { data, error } = await supabase
      .from('standing_questions')
      .select('id, text')
      .eq('active', true)
      .limit(1)
      .single();
    if (error) throw error;
    return { id: data.id, text: data.text };
  }
}
