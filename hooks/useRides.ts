import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { useSession } from '@/stores/session';
import type { Ride, RideParticipant, Profile } from '@/types/db';

export type RidePeekUser = Pick<Profile, 'id' | 'display_name' | 'avatar_url'>;

export type RideWithDriver = Ride & {
  driver: Pick<Profile, 'id' | 'display_name' | 'friend_code' | 'avatar_url'>;
  passengers: RidePeekUser[];
};

export function useRides() {
  const user = useSession((s) => s.user);
  return useQuery({
    queryKey: ['rides', user?.id],
    enabled: !!user?.id,
    queryFn: async (): Promise<RideWithDriver[]> => {
      const { data, error } = await supabase
        .from('rides')
        .select(
          '*, driver:driver_id(id, display_name, friend_code, avatar_url), participants:ride_participants(passenger:passenger_id(id, display_name, avatar_url))',
        )
        .order('scheduled_for', { ascending: false });
      if (error) throw error;
      return ((data ?? []) as unknown as (Ride & {
        driver: Pick<Profile, 'id' | 'display_name' | 'friend_code' | 'avatar_url'>;
        participants: { passenger: RidePeekUser }[];
      })[]).map((r) => ({
        ...r,
        passengers: (r.participants ?? [])
          .map((p) => p.passenger)
          .filter((p): p is RidePeekUser => !!p),
      }));
    },
  });
}

export function useMyParticipations() {
  const user = useSession((s) => s.user);
  return useQuery({
    queryKey: ['my-participations', user?.id],
    enabled: !!user?.id,
    queryFn: async (): Promise<Record<string, number>> => {
      if (!user?.id) return {};
      const { data, error } = await supabase
        .from('ride_participants')
        .select('ride_id, share_amount')
        .eq('passenger_id', user.id);
      if (error) throw error;
      const map: Record<string, number> = {};
      for (const row of (data ?? []) as { ride_id: string; share_amount: number }[]) {
        map[row.ride_id] = Number(row.share_amount);
      }
      return map;
    },
  });
}

export function useRide(id: string | undefined) {
  return useQuery({
    queryKey: ['ride', id],
    enabled: !!id,
    queryFn: async () => {
      if (!id) return null;
      const { data, error } = await supabase
        .from('rides')
        .select('*, driver:driver_id(id, display_name, friend_code)')
        .eq('id', id)
        .single();
      if (error) throw error;
      return data as RideWithDriver;
    },
  });
}

export function useRideParticipants(rideId: string | undefined) {
  return useQuery({
    queryKey: ['ride-participants', rideId],
    enabled: !!rideId,
    queryFn: async () => {
      if (!rideId) return [];
      const { data, error } = await supabase
        .from('ride_participants')
        .select('*, passenger:passenger_id(id, display_name, friend_code)')
        .eq('ride_id', rideId);
      if (error) throw error;
      return (data ?? []) as (RideParticipant & {
        passenger: Pick<Profile, 'id' | 'display_name' | 'friend_code'>;
      })[];
    },
  });
}

export type CreateRideInput = {
  dest_label: string;
  dest_lat?: number;
  dest_lng?: number;
  origin_label?: string;
  origin_lat?: number;
  origin_lng?: number;
  distance_mi: number;
  mpg_snapshot: number;
  price_per_gal: number;
  total_cost: number;
  vehicle_id?: string;
  passenger_ids: string[];
  per_passenger: number;
  scheduled_for: string;
  tolls_amount: number;
  extras_amount: number;
};

export type UpdateRideInput = CreateRideInput & {
  id: string;
};

export function useCreateRide() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: CreateRideInput): Promise<string> => {
      const { data, error } = await supabase.rpc('create_ride', {
        p_dest_label: input.dest_label,
        p_dest_lat: input.dest_lat ?? null,
        p_dest_lng: input.dest_lng ?? null,
        p_origin_label: input.origin_label ?? null,
        p_origin_lat: input.origin_lat ?? null,
        p_origin_lng: input.origin_lng ?? null,
        p_distance_mi: input.distance_mi,
        p_mpg_snapshot: input.mpg_snapshot,
        p_price_per_gal: input.price_per_gal,
        p_total_cost: input.total_cost,
        p_vehicle_id: input.vehicle_id ?? null,
        p_passenger_ids: input.passenger_ids,
        p_per_passenger: input.per_passenger,
        p_scheduled_for: input.scheduled_for,
        p_tolls_amount: input.tolls_amount,
        p_extras_amount: input.extras_amount,
      });
      if (error) throw error;
      return data as string;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['rides'] }),
  });
}

export function useUpdateRide() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: UpdateRideInput): Promise<void> => {
      const { error } = await supabase.rpc('update_ride', {
        p_ride_id: input.id,
        p_dest_label: input.dest_label,
        p_dest_lat: input.dest_lat ?? null,
        p_dest_lng: input.dest_lng ?? null,
        p_origin_label: input.origin_label ?? null,
        p_origin_lat: input.origin_lat ?? null,
        p_origin_lng: input.origin_lng ?? null,
        p_distance_mi: input.distance_mi,
        p_mpg_snapshot: input.mpg_snapshot,
        p_price_per_gal: input.price_per_gal,
        p_total_cost: input.total_cost,
        p_vehicle_id: input.vehicle_id ?? null,
        p_passenger_ids: input.passenger_ids,
        p_per_passenger: input.per_passenger,
        p_scheduled_for: input.scheduled_for,
        p_tolls_amount: input.tolls_amount,
        p_extras_amount: input.extras_amount,
      });
      if (error) throw error;
    },
    onSuccess: (_d, input) => {
      qc.invalidateQueries({ queryKey: ['rides'] });
      qc.invalidateQueries({ queryKey: ['ride', input.id] });
      qc.invalidateQueries({ queryKey: ['ride-participants', input.id] });
    },
  });
}

export function useDeleteRide() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (rideId: string): Promise<void> => {
      const { error } = await supabase.rpc('delete_ride', { p_ride_id: rideId });
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['rides'] }),
  });
}

export function useJoinRideByCode() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (code: string) => {
      const { data, error } = await supabase.rpc('join_ride_by_code', {
        p_code: code.trim().toUpperCase(),
      });
      if (error) throw error;
      return data as string;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['rides'] }),
  });
}
