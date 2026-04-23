import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { useSession } from '@/stores/session';
import type { Profile, FriendRequest } from '@/types/db';

export function useFriends() {
  const user = useSession((s) => s.user);
  return useQuery({
    queryKey: ['friends', user?.id],
    enabled: !!user?.id,
    queryFn: async (): Promise<Profile[]> => {
      if (!user?.id) return [];
      const { data, error } = await supabase
        .from('friendships')
        .select('friend:friend_id(*)')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return ((data ?? []) as unknown as { friend: Profile }[]).map((r) => r.friend);
    },
  });
}

export type FriendRequestWithProfiles = FriendRequest & {
  from: Pick<Profile, 'id' | 'display_name' | 'friend_code' | 'avatar_url'>;
  to: Pick<Profile, 'id' | 'display_name' | 'friend_code' | 'avatar_url'>;
};

export function useFriendRequests() {
  const user = useSession((s) => s.user);
  return useQuery({
    queryKey: ['friend-requests', user?.id],
    enabled: !!user?.id,
    queryFn: async (): Promise<FriendRequestWithProfiles[]> => {
      const { data, error } = await supabase
        .from('friend_requests')
        .select('*, from:from_user_id(id, display_name, friend_code, avatar_url), to:to_user_id(id, display_name, friend_code, avatar_url)')
        .eq('status', 'pending')
        .order('created_at', { ascending: false });
      if (error) throw error;
      return (data ?? []) as unknown as FriendRequestWithProfiles[];
    },
  });
}

const USERNAME_RE = /^[a-zA-Z0-9_]{3,20}$/;

export function useSendFriendRequest() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (friendCode: string): Promise<string | null> => {
      const code = friendCode.trim().replace(/^@/, '');
      if (!USERNAME_RE.test(code)) {
        throw new Error('Username must be 3–20 letters, numbers, or _');
      }
      const { data, error } = await supabase.rpc('send_friend_request', { p_code: code });
      if (error) throw error;
      return data as string | null;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['friends'] });
      qc.invalidateQueries({ queryKey: ['friend-requests'] });
    },
  });
}

export function useAcceptFriendRequest() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (requestId: string) => {
      const { error } = await supabase.rpc('accept_friend_request', { p_request_id: requestId });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['friends'] });
      qc.invalidateQueries({ queryKey: ['friend-requests'] });
    },
  });
}

export function useRejectFriendRequest() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (requestId: string) => {
      const { error } = await supabase.rpc('reject_friend_request', { p_request_id: requestId });
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['friend-requests'] }),
  });
}
