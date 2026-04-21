import { useState } from 'react';
import { View } from 'react-native';
import { Link } from 'expo-router';
import { Screen, Text, Input, Button } from '@/components/ui';
import { supabase } from '@/lib/supabase';

export default function SignIn() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSignIn() {
    setLoading(true);
    setError(null);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) setError(error.message);
    setLoading(false);
  }

  return (
    <Screen scroll>
      <View className="flex-1 justify-center gap-8">
        <View className="gap-2">
          <Text variant="display">GasSplit</Text>
          <Text variant="muted">Split gas with friends. Simple.</Text>
        </View>

        <View className="gap-4">
          <Input
            label="Email"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            placeholder="you@example.com"
          />
          <Input
            label="Password"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            placeholder="••••••••"
          />
          {error ? <Text variant="muted" className="text-red-500">{error}</Text> : null}
          <Button label="Sign in" onPress={handleSignIn} loading={loading} />
        </View>

        <Link href="/(auth)/sign-up" asChild>
          <Button label="Create an account" variant="secondary" />
        </Link>
      </View>
    </Screen>
  );
}
