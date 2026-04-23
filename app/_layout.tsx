import '../global.css';
import { useEffect } from 'react';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useColorScheme, View } from 'react-native';
import { useSession } from '@/stores/session';

const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 30_000, retry: 1 } },
});

export default function RootLayout() {
  const scheme = useColorScheme();
  const { session, initializing, bootstrap } = useSession();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    bootstrap();
  }, [bootstrap]);

  useEffect(() => {
    if (initializing) return;
    const inAuthGroup = segments[0] === '(auth)';
    if (!session && !inAuthGroup) {
      router.replace('/(auth)/sign-in');
    } else if (session && inAuthGroup) {
      router.replace('/(tabs)');
    }
  }, [session, initializing, segments, router]);

  if (initializing) {
    return <View className="flex-1 bg-paper dark:bg-ink" />;
  }

  return (
    <QueryClientProvider client={queryClient}>
      <GestureHandlerRootView style={{ flex: 1 }}>
        <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: scheme === 'dark' ? '#0a0a0a' : '#EEEBE6' },
          }}
        >
          <Stack.Screen name="(auth)" />
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="ride/new" options={{ presentation: 'modal' }} />
          <Stack.Screen name="ride/join" options={{ presentation: 'modal' }} />
          <Stack.Screen name="ride/[id]" />
          <Stack.Screen name="ride/edit/[id]" />
          <Stack.Screen name="ride-post/new" options={{ presentation: 'modal' }} />
          <Stack.Screen name="ride-post/[id]" />
          <Stack.Screen name="ride-post/volunteer/[id]" options={{ presentation: 'modal' }} />
          <Stack.Screen name="ride-post/request-driver/[id]" options={{ presentation: 'modal' }} />
          <Stack.Screen name="ride-post/chat/[id]" />
          <Stack.Screen name="ride-post/members/[id]" options={{ presentation: 'modal' }} />
          <Stack.Screen name="ride-post/ask-friend/[id]" options={{ presentation: 'modal' }} />
          <Stack.Screen name="qr/share" options={{ presentation: 'modal' }} />
          <Stack.Screen name="qr/scan" options={{ presentation: 'modal' }} />
          <Stack.Screen name="vehicle/new" options={{ presentation: 'modal' }} />
          <Stack.Screen name="vehicle/[id]" />
        </Stack>
      </GestureHandlerRootView>
    </QueryClientProvider>
  );
}
