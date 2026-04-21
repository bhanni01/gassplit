import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { useSession } from '@/stores/session';
import type { Profile } from '@/types/db';

export function useProfile() {
  const user = useSession((s) => s.user);
  return useQuery({
    queryKey: ['profile', user?.id],
    enabled: !!user?.id,
    queryFn: async (): Promise<Profile | null> => {
      if (!user?.id) return null;
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', user.id)
        .single();
      if (error) {
        console.warn('[useProfile] fetch failed:', error.message, 'userId:', user.id);
        throw error;
      }
      console.log('[useProfile] got profile:', data);
      return data as Profile;
    },
  });
}

export function useUpdateProfile() {
  const user = useSession((s) => s.user);
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (patch: Partial<Pick<Profile, 'display_name' | 'expo_push_token'>>) => {
      if (!user?.id) throw new Error('not authenticated');
      const { error } = await supabase.from('profiles').update(patch).eq('id', user.id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['profile'] }),
  });
}
