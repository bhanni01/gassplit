import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { useSession } from '@/stores/session';
import type { Profile, RidePostMessage } from '@/types/db';

export type RidePostMessageRow = RidePostMessage & {
  sender: Pick<Profile, 'id' | 'display_name' | 'friend_code'>;
};

export function useRidePostMessages(postId: string | undefined) {
  return useQuery({
    queryKey: ['ride-post-messages', postId],
    enabled: !!postId,
    refetchInterval: 3000,
    queryFn: async (): Promise<RidePostMessageRow[]> => {
      if (!postId) return [];
      const { data, error } = await supabase
        .from('ride_post_messages')
        .select('*, sender:sender_id(id, display_name, friend_code)')
        .eq('post_id', postId)
        .order('created_at', { ascending: true });
      if (error) throw error;
      return (data ?? []) as unknown as RidePostMessageRow[];
    },
  });
}

export function useSendRidePostMessage() {
  const user = useSession((s) => s.user);
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ postId, content }: { postId: string; content: string }) => {
      if (!user?.id) throw new Error('not authenticated');
      const trimmed = content.trim();
      if (!trimmed) throw new Error('empty message');
      const { error } = await supabase
        .from('ride_post_messages')
        .insert({ post_id: postId, sender_id: user.id, content: trimmed });
      if (error) throw error;
    },
    onSuccess: (_d, { postId }) => {
      qc.invalidateQueries({ queryKey: ['ride-post-messages', postId] });
    },
  });
}

export function useMarkMessagesRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (postId: string) => {
      const { error } = await supabase.rpc('mark_ride_post_messages_read', {
        p_post_id: postId,
      });
      if (error) throw error;
    },
    onSuccess: (_d, postId) => {
      qc.invalidateQueries({ queryKey: ['ride-post-messages', postId] });
    },
  });
}
