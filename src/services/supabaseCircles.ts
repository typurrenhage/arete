import type { Circle, CircleInvite, CircleMessage } from '@/src/models/types';
import type { CirclesService } from './types';
import { supabase } from './supabase';

export class SupabaseCircles implements CirclesService {
  async fetchMyCircles(userID: string): Promise<Circle[]> {
    const { data, error } = await supabase
      .from('circle_members')
      .select('circles(*)')
      .eq('user_id', userID);
    if (error) throw error;
    return (data ?? [])
      .map((row: any) => row.circles)
      .filter(Boolean)
      .map(rowToCircle);
  }

  async fetchIncomingInvites(userID: string): Promise<CircleInvite[]> {
    const { data, error } = await supabase
      .from('circle_invites')
      .select('id, circle_id, inviter_id, circles(name)')
      .eq('invitee_id', userID)
      .eq('status', 'pending');
    if (error) throw error;
    return (data ?? []).map((r: any) => ({
      id: r.id,
      circleID: r.circle_id,
      circleName: r.circles?.name ?? 'a circle',
      inviterID: r.inviter_id,
    }));
  }

  async createCircle(name: string, topic: string): Promise<string> {
    const { data, error } = await supabase.rpc('create_circle', { name, topic: topic || null });
    if (error) throw error;
    return data as string;
  }

  async inviteToCircle(circleID: string, inviteeID: string): Promise<void> {
    const { error } = await supabase.rpc('invite_to_circle', { cid: circleID, invitee: inviteeID });
    if (error) throw error;
  }

  async acceptInvite(inviteID: string): Promise<string> {
    const { data, error } = await supabase.rpc('accept_circle_invite', { invite_id: inviteID });
    if (error) throw error;
    return data as string;
  }

  async declineInvite(inviteID: string): Promise<void> {
    const { error } = await supabase.rpc('decline_circle_invite', { invite_id: inviteID });
    if (error) throw error;
  }

  async fetchCircle(circleID: string): Promise<Circle | null> {
    const { data, error } = await supabase.from('circles').select('*').eq('id', circleID).maybeSingle();
    if (error) throw error;
    return data ? rowToCircle(data) : null;
  }

  async fetchMemberIDs(circleID: string): Promise<string[]> {
    const { data, error } = await supabase
      .from('circle_members')
      .select('user_id')
      .eq('circle_id', circleID);
    if (error) throw error;
    return (data ?? []).map((r: any) => r.user_id);
  }

  async fetchMessages(circleID: string): Promise<CircleMessage[]> {
    const { data, error } = await supabase
      .from('circle_messages')
      .select('*')
      .eq('circle_id', circleID)
      .order('created_at', { ascending: true });
    if (error) throw error;
    return (data ?? []).map(rowToCircleMessage);
  }

  async sendMessage(circleID: string, senderID: string, text: string): Promise<CircleMessage> {
    const { data, error } = await supabase
      .from('circle_messages')
      .insert({ circle_id: circleID, sender_id: senderID, text })
      .select()
      .single();
    if (error) throw error;
    return rowToCircleMessage(data);
  }

  subscribeToMessages(circleID: string, onMessage: (m: CircleMessage) => void): () => void {
    const channel = supabase
      .channel(`circle:${circleID}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'circle_messages',
          filter: `circle_id=eq.${circleID}`,
        },
        (payload) => onMessage(rowToCircleMessage(payload.new)),
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }
}

function rowToCircle(row: any): Circle {
  return {
    id: row.id,
    name: row.name,
    topic: row.topic ?? null,
    createdBy: row.created_by,
    createdAt: new Date(row.created_at).getTime(),
  };
}

function rowToCircleMessage(row: any): CircleMessage {
  return {
    id: row.id,
    circleID: row.circle_id,
    senderID: row.sender_id,
    text: row.text,
    timestamp: new Date(row.created_at).getTime(),
  };
}
