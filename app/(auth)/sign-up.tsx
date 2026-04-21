import { useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { Screen, Text, Input, Button } from '@/components/ui';
import { supabase } from '@/lib/supabase';

export default function SignUp() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  async function handleSignUp() {
    setLoading(true);
    setError(null);
    setInfo(null);
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { display_name: displayName } },
    });
    if (error) {
      setError(error.message);
      setLoading(false);
      return;
    }
    if (data.user && displayName) {
      await supabase.from('profiles').update({ display_name: displayName }).eq('id', data.user.id);
    }
    setLoading(false);
    if (!data.session) {
      setInfo('Check your email to confirm your account.');
    }
  }

  return (
    <Screen scroll>
      <View className="flex-1 justify-center gap-8">
        <View className="gap-2">
          <Text variant="display">Create account</Text>
          <Text variant="muted">Start splitting gas in under a minute.</Text>
        </View>

        <View className="gap-4">
          <Input label="Name" value={displayName} onChangeText={setDisplayName} placeholder="Your name" />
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
            placeholder="At least 6 characters"
          />
          {error ? <Text variant="muted" className="text-red-500">{error}</Text> : null}
          {info ? <Text variant="muted">{info}</Text> : null}
          <Button label="Create account" onPress={handleSignUp} loading={loading} />
        </View>

        <Button label="Back to sign in" variant="ghost" onPress={() => router.back()} />
      </View>
    </Screen>
  );
}
