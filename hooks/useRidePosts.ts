import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { useSession } from '@/stores/session';
import type {
  Profile,
  RidePost,
  RidePostKind,
  RidePostInterestRole,
  RidePostInterestStatus,
} from '@/types/db';

export type RidePostPeekUser = Pick<Profile, 'id' | 'display_name' | 'avatar_url'>;

export type RidePostWithCreator = RidePost & {
  creator: Pick<Profile, 'id' | 'display_name' | 'friend_code' | 'avatar_url'>;
  joined_count: number; // accepted passengers (excludes driver role)
  has_driver: boolean;
  going: RidePostPeekUser[]; // everyone accepted (passengers + driver)
};

export function useRidePosts() {
  const user = useSession((s) => s.user);
  return useQuery({
    queryKey: ['ride-posts', user?.id],
    enabled: !!user?.id,
    refetchInterval: 5000,
    queryFn: async (): Promise<RidePostWithCreator[]> => {
      const { data, error } = await supabase
        .from('ride_posts')
        .select(
          '*, creator:creator_id(id, display_name, friend_code, avatar_url), interests:ride_post_interests(user_id, status, role, user:user_id(id, display_name, avatar_url))',
        )
        .eq('status', 'open')
        .order('scheduled_for', { ascending: true });
      if (error) throw error;
      return ((data ?? []) as unknown as (RidePost & {
        creator: Pick<Profile, 'id' | 'display_name' | 'friend_code' | 'avatar_url'>;
        interests: {
          user_id: string;
          status: RidePostInterestStatus;
          role: RidePostInterestRole;
          user: RidePostPeekUser;
        }[];
      })[]).map((p) => ({
        ...p,
        joined_count: (p.interests ?? []).filter(
          (i) => i.status === 'accepted' && i.role === 'passenger',
        ).length,
        has_driver: (p.interests ?? []).some(
          (i) => i.status === 'accepted' && i.role === 'driver',
        ),
        going: (p.interests ?? [])
          .filter((i) => i.status === 'accepted' && !!i.user)
          .map((i) => i.user),
      }));
    },
  });
}

export function useRidePost(id: string | undefined) {
  return useQuery({
    queryKey: ['ride-post', id],
    enabled: !!id,
    refetchInterval: 5000,
    queryFn: async (): Promise<RidePostWithCreator | null> => {
      if (!id) return null;
      const { data, error } = await supabase
        .from('ride_posts')
        .select('*, creator:creator_id(id, display_name, friend_code, avatar_url)')
        .eq('id', id)
        .single();
      if (error) throw error;
      return data as unknown as RidePostWithCreator;
    },
  });
}

export type RidePostInterestRow = {
  post_id: string;
  user_id: string;
  role: RidePostInterestRole;
  status: RidePostInterestStatus;
  created_at: string;
  user: Pick<Profile, 'id' | 'display_name' | 'friend_code' | 'avatar_url'>;
};

export function useRidePostInterests(postId: string | undefined) {
  return useQuery({
    queryKey: ['ride-post-interests', postId],
    enabled: !!postId,
    refetchInterval: 5000,
    queryFn: async (): Promise<RidePostInterestRow[]> => {
      if (!postId) return [];
      const { data, error } = await supabase
        .from('ride_post_interests')
        .select('*, user:user_id(id, display_name, friend_code, avatar_url)')
        .eq('post_id', postId);
      if (error) throw error;
      return (data ?? []) as unknown as RidePostInterestRow[];
    },
  });
}

// Returns map of post_id → { status, role } for the current user
export type MyInterestEntry = { status: RidePostInterestStatus; role: RidePostInterestRole };

export function useMyInterests() {
  const user = useSession((s) => s.user);
  return useQuery({
    queryKey: ['my-ride-post-interests', user?.id],
    enabled: !!user?.id,
    refetchInterval: 5000,
    queryFn: async (): Promise<Record<string, MyInterestEntry>> => {
      if (!user?.id) return {};
      const { data, error } = await supabase
        .from('ride_post_interests')
        .select('post_id, status, role')
        .eq('user_id', user.id);
      if (error) throw error;
      const map: Record<string, MyInterestEntry> = {};
      for (const row of (data ?? []) as {
        post_id: string;
        status: RidePostInterestStatus;
        role: RidePostInterestRole;
      }[]) {
        map[row.post_id] = { status: row.status, role: row.role };
      }
      return map;
    },
  });
}

// Invitations the current user has received (pending interests on posts they didn't create)
export type MyInvitation = {
  post: RidePost & { creator: Pick<Profile, 'id' | 'display_name' | 'friend_code'> };
  accepted_count: number;
  role: RidePostInterestRole;
};

export function useMyInvitations() {
  const user = useSession((s) => s.user);
  return useQuery({
    queryKey: ['my-ride-post-invitations', user?.id],
    enabled: !!user?.id,
    refetchInterval: 5000,
    queryFn: async (): Promise<MyInvitation[]> => {
      if (!user?.id) return [];
      const { data, error } = await supabase
        .from('ride_post_interests')
        .select('role, post:post_id(*, creator:creator_id(id, display_name, friend_code, avatar_url), interests:ride_post_interests(status, role))')
        .eq('user_id', user.id)
        .eq('status', 'pending');
      if (error) throw error;
      return ((data ?? []) as unknown as {
        role: RidePostInterestRole;
        post: RidePost & {
          creator: Pick<Profile, 'id' | 'display_name' | 'friend_code' | 'avatar_url'>;
          interests: { status: RidePostInterestStatus; role: RidePostInterestRole }[];
        };
      }[])
        .filter((r) => r.post && r.post.status === 'open')
        .map((r) => ({
          post: r.post,
          role: r.role,
          accepted_count: (r.post.interests ?? []).filter(
            (i) => i.status === 'accepted' && i.role === 'passenger',
          ).length,
        }));
    },
  });
}

export function useFriendsWithVehicles() {
  const user = useSession((s) => s.user);
  return useQuery({
    queryKey: ['friends-with-vehicles', user?.id],
    enabled: !!user?.id,
    queryFn: async (): Promise<Set<string>> => {
      const { data, error } = await supabase.rpc('friends_with_vehicles');
      if (error) throw error;
      return new Set(((data ?? []) as { user_id: string }[]).map((r) => r.user_id));
    },
  });
}

export function useSendDriveRequest() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ postId, targetUserId }: { postId: string; targetUserId: string }) => {
      const { error } = await supabase.rpc('send_drive_request', {
        p_post_id: postId,
        p_target_user_id: targetUserId,
      });
      if (error) throw error;
    },
    onSuccess: (_d, { postId }) => {
      qc.invalidateQueries({ queryKey: ['ride-post', postId] });
      qc.invalidateQueries({ queryKey: ['ride-post-interests', postId] });
      qc.invalidateQueries({ queryKey: ['ride-posts'] });
    },
  });
}

export type CreateRidePostInput = {
  kind: RidePostKind;
  origin_label?: string;
  dest_label: string;
  scheduled_for: string;
  notes?: string;
  distance_mi: number;
  mpg: number;
  price_per_gal: number;
  max_seats: number;
  tolls_amount: number;
  extras_amount: number;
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

export type CreateDriverWantedInput = {
  origin_label?: string;
  dest_label: string;
  scheduled_for: string;
  notes?: string;
  invited_user_ids: string[];
  distance_mi?: number;
  price_per_gal?: number;
  tolls_amount?: number;
  extras_amount?: number;
  max_seats?: number;
};

export function useCreateDriverWantedPost() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: CreateDriverWantedInput): Promise<string> => {
      const { data, error } = await supabase.rpc('create_driver_wanted_post', {
        p_origin_label: input.origin_label ?? null,
        p_dest_label: input.dest_label,
        p_scheduled_for: input.scheduled_for,
        p_notes: input.notes ?? null,
        p_invited_user_ids: input.invited_user_ids,
        p_distance_mi: input.distance_mi ?? null,
        p_price_per_gal: input.price_per_gal ?? null,
        p_tolls_amount: input.tolls_amount ?? null,
        p_extras_amount: input.extras_amount ?? null,
        p_max_seats: input.max_seats ?? null,
      });
      if (error) throw error;
      return data as string;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['ride-posts'] });
      qc.invalidateQueries({ queryKey: ['my-ride-post-interests'] });
      qc.invalidateQueries({ queryKey: ['my-ride-post-invitations'] });
    },
  });
}

export function useJoinRidePost() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ postId, role }: { postId: string; role: RidePostInterestRole }) => {
      const { error } = await supabase.rpc('join_ride_post', { p_post_id: postId, p_role: role });
      if (error) throw error;
    },
    onSuccess: (_d, { postId }) => {
      qc.invalidateQueries({ queryKey: ['ride-posts'] });
      qc.invalidateQueries({ queryKey: ['ride-post', postId] });
      qc.invalidateQueries({ queryKey: ['ride-post-interests', postId] });
      qc.invalidateQueries({ queryKey: ['my-ride-post-interests'] });
    },
  });
}

export type VolunteerAsDriverInput = {
  postId: string;
  mpg: number;
  maxSeats?: number;
};

export function useVolunteerAsDriver() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ postId, mpg, maxSeats }: VolunteerAsDriverInput) => {
      const { error } = await supabase.rpc('volunteer_as_driver', {
        p_post_id: postId,
        p_mpg: mpg,
        p_max_seats: maxSeats ?? null,
      });
      if (error) throw error;
    },
    onSuccess: (_d, { postId }) => {
      qc.invalidateQueries({ queryKey: ['ride-posts'] });
      qc.invalidateQueries({ queryKey: ['ride-post', postId] });
      qc.invalidateQueries({ queryKey: ['ride-post-interests', postId] });
      qc.invalidateQueries({ queryKey: ['my-ride-post-interests'] });
    },
  });
}

export function useLeaveRidePost() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (postId: string) => {
      const { error } = await supabase.rpc('leave_ride_post', { p_post_id: postId });
      if (error) throw error;
    },
    onSuccess: (_d, postId) => {
      qc.invalidateQueries({ queryKey: ['ride-posts'] });
      qc.invalidateQueries({ queryKey: ['ride-post', postId] });
      qc.invalidateQueries({ queryKey: ['ride-post-interests', postId] });
      qc.invalidateQueries({ queryKey: ['my-ride-post-interests'] });
    },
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

export function useAcceptInvitation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (postId: string) => {
      const { error } = await supabase.rpc('accept_ride_post_invitation', { p_post_id: postId });
      if (error) throw error;
    },
    onSuccess: (_d, postId) => {
      qc.invalidateQueries({ queryKey: ['ride-posts'] });
      qc.invalidateQueries({ queryKey: ['ride-post', postId] });
      qc.invalidateQueries({ queryKey: ['ride-post-interests', postId] });
      qc.invalidateQueries({ queryKey: ['my-ride-post-interests'] });
      qc.invalidateQueries({ queryKey: ['my-ride-post-invitations'] });
    },
  });
}

export function useDeclineInvitation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (postId: string) => {
      const { error } = await supabase.rpc('decline_ride_post_invitation', { p_post_id: postId });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['my-ride-post-invitations'] });
    },
  });
}
