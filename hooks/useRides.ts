import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { useSession } from '@/stores/session';
import type { Ride, RideParticipant, Profile } from '@/types/db';

export type RideWithDriver = Ride & { driver: Pick<Profile, 'id' | 'display_name' | 'friend_code'> };

export function useRides() {
  const user = useSession((s) => s.user);
  return useQuery({
    queryKey: ['rides', user?.id],
    enabled: !!user?.id,
    queryFn: async (): Promise<RideWithDriver[]> => {
      const { data, error } = await supabase
        .from('rides')
        .select('*, driver:driver_id(id, display_name, friend_code)')
        .order('created_at', { ascending: false });
      if (error) throw error;
      return (data ?? []) as RideWithDriver[];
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
};

export function useCreateRide() {
  const user = useSession((s) => s.user);
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: CreateRideInput) => {
      if (!user?.id) throw new Error('not authenticated');
      const {
        passenger_ids,
        per_passenger,
        ...rideFields
      } = input;

      const { data: ride, error } = await supabase
        .from('rides')
        .insert({ ...rideFields, driver_id: user.id, status: 'active' })
        .select()
        .single();
      if (error) throw error;

      if (passenger_ids.length > 0) {
        const rows = passenger_ids.map((pid) => ({
          ride_id: ride.id,
          passenger_id: pid,
          share_amount: per_passenger,
        }));
        const { error: pErr } = await supabase.from('ride_participants').insert(rows);
        if (pErr) throw pErr;
      }

      return ride as Ride;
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
