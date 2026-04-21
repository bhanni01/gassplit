import { useState } from 'react';
import { Alert, View } from 'react-native';
import { router } from 'expo-router';
import { Screen, Text, Input, Button, Header } from '@/components/ui';
import { useJoinRideByCode } from '@/hooks/useRides';

export default function JoinRide() {
  const [code, setCode] = useState('');
  const join = useJoinRideByCode();

  async function handleJoin() {
    try {
      const rideId = await join.mutateAsync(code);
      router.replace({ pathname: '/ride/[id]', params: { id: rideId } });
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Failed to join ride';
      Alert.alert('Could not join', msg);
    }
  }

  return (
    <Screen header={<Header variant="close" />}>
      <View className="flex-1 justify-center gap-6">
        <View className="gap-2">
          <Text variant="display">Join ride</Text>
          <Text variant="muted">Enter the 6-character code from the driver.</Text>
        </View>
        <Input
          value={code}
          onChangeText={(t) => setCode(t.toUpperCase())}
          autoCapitalize="characters"
          maxLength={6}
          placeholder="ABC123"
        />
        <Button label="Join ride" onPress={handleJoin} loading={join.isPending} />
      </View>
    </Screen>
  );
}
