import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { useSession } from '@/stores/session';
import type { Profile, RidePost, RidePostKind } from '@/types/db';

export type RidePostWithCreator = RidePost & {
  creator: Pick<Profile, 'id' | 'display_name' | 'friend_code'>;
};

export function useRidePosts() {
  const user = useSession((s) => s.user);
  return useQuery({
    queryKey: ['ride-posts', user?.id],
    enabled: !!user?.id,
    queryFn: async (): Promise<RidePostWithCreator[]> => {
      const nowIso = new Date().toISOString();
      const { data, error } = await supabase
        .from('ride_posts')
        .select('*, creator:creator_id(id, display_name, friend_code)')
        .eq('status', 'open')
        .gte('scheduled_for', nowIso)
        .order('scheduled_for', { ascending: true });
      if (error) throw error;
      return (data ?? []) as unknown as RidePostWithCreator[];
    },
  });
}

export function useRidePost(id: string | undefined) {
  return useQuery({
    queryKey: ['ride-post', id],
    enabled: !!id,
    queryFn: async (): Promise<RidePostWithCreator | null> => {
      if (!id) return null;
      const { data, error } = await supabase
        .from('ride_posts')
        .select('*, creator:creator_id(id, display_name, friend_code)')
        .eq('id', id)
        .single();
      if (error) throw error;
      return data as unknown as RidePostWithCreator;
    },
  });
}

export function useRidePostInterests(postId: string | undefined) {
  return useQuery({
    queryKey: ['ride-post-interests', postId],
    enabled: !!postId,
    queryFn: async () => {
      if (!postId) return [];
      const { data, error } = await supabase
        .from('ride_post_interests')
        .select('*, user:user_id(id, display_name, friend_code)')
        .eq('post_id', postId);
      if (error) throw error;
      return (data ?? []) as unknown as {
        post_id: string;
        user_id: string;
        created_at: string;
        user: Pick<Profile, 'id' | 'display_name' | 'friend_code'>;
      }[];
    },
  });
}

export function useMyInterests() {
  const user = useSession((s) => s.user);
  return useQuery({
    queryKey: ['my-ride-post-interests', user?.id],
    enabled: !!user?.id,
    queryFn: async (): Promise<Set<string>> => {
      if (!user?.id) return new Set();
      const { data, error } = await supabase
        .from('ride_post_interests')
        .select('post_id')
        .eq('user_id', user.id);
      if (error) throw error;
      return new Set((data ?? []).map((r: { post_id: string }) => r.post_id));
    },
  });
}

export type CreateRidePostInput = {
  kind: RidePostKind;
  dest_label: string;
  scheduled_for: string;
  notes?: string;
};

export function useCreateRidePost() {
  const user = useSession((s) => s.user);
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: CreateRidePostInput): Promise<string> => {
      if (!user?.id) throw new Error('not authenticated');
      const { data, error } = await supabase
        .from('ride_posts')
        .insert({ ...input, creator_id: user.id })
        .select()
        .single();
      if (error) throw error;
      return (data as { id: string }).id;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['ride-posts'] }),
  });
}

export function useCancelRidePost() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (postId: string) => {
      const { error } = await supabase
        .from('ride_posts')
        .update({ status: 'cancelled' })
        .eq('id', postId);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['ride-posts'] });
      qc.invalidateQueries({ queryKey: ['ride-post'] });
    },
  });
}

export function useToggleInterest() {
  const user = useSession((s) => s.user);
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ postId, on }: { postId: string; on: boolean }) => {
      if (!user?.id) throw new Error('not authenticated');
      if (on) {
        const { error } = await supabase
          .from('ride_post_interests')
          .insert({ post_id: postId, user_id: user.id });
        if (error && !error.message.includes('duplicate')) throw error;
      } else {
        const { error } = await supabase
          .from('ride_post_interests')
          .delete()
          .eq('post_id', postId)
          .eq('user_id', user.id);
        if (error) throw error;
      }
    },
    onSuccess: (_d, { postId }) => {
      qc.invalidateQueries({ queryKey: ['my-ride-post-interests'] });
      qc.invalidateQueries({ queryKey: ['ride-post-interests', postId] });
    },
  });
}
