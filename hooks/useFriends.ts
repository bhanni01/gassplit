import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { useSession } from '@/stores/session';
import type { Profile } from '@/types/db';

export function useFriends() {
  const user = useSession((s) => s.user);
  return useQuery({
    queryKey: ['friends', user?.id],
    enabled: !!user?.id,
    queryFn: async (): Promise<Profile[]> => {
      const { data, error } = await supabase
        .from('friendships')
        .select('friend:friend_id(*)')
        .order('created_at', { ascending: false });
      if (error) throw error;
      return ((data ?? []) as unknown as { friend: Profile }[]).map((r) => r.friend);
    },
  });
}

export function useAddFriendByCode() {
  const user = useSession((s) => s.user);
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (friendCode: string): Promise<Profile> => {
      if (!user?.id) throw new Error('not authenticated');
      const code = friendCode.trim().toUpperCase();
      if (code.length !== 6) throw new Error('Friend codes are 6 characters');

      const { data: friend, error: lookupErr } = await supabase
        .from('profiles')
        .select('*')
        .eq('friend_code', code)
        .maybeSingle();
      if (lookupErr) throw lookupErr;
      if (!friend) throw new Error('No user with that code');
      if (friend.id === user.id) throw new Error("That's your own code");

      const { error: insertErr } = await supabase.from('friendships').insert([
        { user_id: user.id, friend_id: friend.id },
        { user_id: friend.id, friend_id: user.id },
      ]);
      if (insertErr && !insertErr.message.includes('duplicate')) throw insertErr;

      return friend as Profile;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['friends'] }),
  });
}
