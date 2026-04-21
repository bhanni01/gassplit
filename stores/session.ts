import { create } from 'zustand';
import type { Session, User } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
import { registerForPushAsync } from '@/lib/push';

type SessionState = {
  session: Session | null;
  user: User | null;
  initializing: boolean;
  bootstrap: () => Promise<void>;
  signOut: () => Promise<void>;
};

async function syncPushToken(userId: string) {
  try {
    const token = await registerForPushAsync();
    if (!token) return;
    await supabase.from('profiles').update({ expo_push_token: token }).eq('id', userId);
  } catch (e) {
    console.warn('[push] registration failed', e);
  }
}

export const useSession = create<SessionState>((set) => ({
  session: null,
  user: null,
  initializing: true,

  bootstrap: async () => {
    const { data } = await supabase.auth.getSession();
    set({
      session: data.session ?? null,
      user: data.session?.user ?? null,
      initializing: false,
    });

    if (data.session?.user?.id) {
      syncPushToken(data.session.user.id);
    }

    supabase.auth.onAuthStateChange((_event, session) => {
      set({ session, user: session?.user ?? null });
      if (session?.user?.id) {
        syncPushToken(session.user.id);
      }
    });
  },

  signOut: async () => {
    await supabase.auth.signOut();
    set({ session: null, user: null });
  },
}));
