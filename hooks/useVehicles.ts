import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { useSession } from '@/stores/session';
import type { Vehicle } from '@/types/db';

export function useVehicles() {
  const user = useSession((s) => s.user);
  return useQuery({
    queryKey: ['vehicles', user?.id],
    enabled: !!user?.id,
    queryFn: async (): Promise<Vehicle[]> => {
      const { data, error } = await supabase
        .from('vehicles')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw error;
      return (data ?? []) as Vehicle[];
    },
  });
}

export function useVehicle(id: string | undefined) {
  return useQuery({
    queryKey: ['vehicle', id],
    enabled: !!id,
    queryFn: async (): Promise<Vehicle | null> => {
      if (!id) return null;
      const { data, error } = await supabase.from('vehicles').select('*').eq('id', id).single();
      if (error) throw error;
      return data as Vehicle;
    },
  });
}

export function useUpsertVehicle() {
  const user = useSession((s) => s.user);
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: Omit<Vehicle, 'id' | 'owner_id' | 'created_at'> & { id?: string }) => {
      if (!user?.id) throw new Error('not authenticated');
      const payload = { ...v, owner_id: user.id };
      const { data, error } = await supabase.from('vehicles').upsert(payload).select().single();
      if (error) throw error;
      return data as Vehicle;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['vehicles'] }),
  });
}

export function useDeleteVehicle() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('vehicles').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['vehicles'] }),
  });
}
