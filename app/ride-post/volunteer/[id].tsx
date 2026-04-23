import { useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Screen, Text, Input, Button, Card, Header } from '@/components/ui';
import { useVolunteerAsDriver, useRidePost } from '@/hooks/useRidePosts';
import { useVehicles } from '@/hooks/useVehicles';

export default function VolunteerAsDriver() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: post } = useRidePost(id);
  const { data: vehicles } = useVehicles();
  const volunteer = useVolunteerAsDriver();

  const [vehicleId, setVehicleId] = useState<string | undefined>();
  const [customMpg, setCustomMpg] = useState('');
  const [maxSeats, setMaxSeats] = useState('');

  const vehicle = vehicles?.find((v) => v.id === vehicleId);
  const mpgEffective = vehicle ? vehicle.mpg : Number(customMpg);
  const seats = Number(maxSeats);

  const canSubmit = Number.isFinite(mpgEffective) && mpgEffective > 0;

  async function handleSubmit() {
    if (!canSubmit) {
      Alert.alert('Enter MPG', 'Pick a saved vehicle or enter MPG manually.');
      return;
    }
    try {
      await volunteer.mutateAsync({
        postId: id,
        mpg: mpgEffective,
        maxSeats: Number.isInteger(seats) && seats > 0 ? seats : undefined,
      });
      router.back();
    } catch (e: unknown) {
      Alert.alert('Could not volunteer', e instanceof Error ? e.message : 'Unknown error');
    }
  }

  return (
    <Screen scroll header={<Header variant="close" />}>
      <View className="gap-6">
        <View className="gap-2">
          <Text variant="display">Offer to drive</Text>
          <Text variant="muted">
            {post ? `${post.origin_label ? post.origin_label + ' → ' : ''}${post.dest_label}` : ''}
          </Text>
          <Text variant="muted">
            Your vehicle's MPG sets the cost for everyone. Seat count is optional (defaults to however many can fit).
          </Text>
        </View>

        <View className="gap-3">
          <Text variant="label">Vehicle</Text>
          {vehicles && vehicles.length > 0 ? (
            vehicles.map((v) => (
              <Pressable key={v.id} onPress={() => setVehicleId(v.id === vehicleId ? undefined : v.id)}>
                <Card className={`flex-row items-center justify-between ${v.id === vehicleId ? 'border-ink dark:border-paper' : ''}`}>
                  <View>
                    <Text variant="body">{v.nickname ?? (`${v.year ?? ''} ${v.make ?? ''} ${v.model ?? ''}`.trim() || 'Vehicle')}</Text>
                    <Text variant="muted">{Number(v.mpg).toFixed(0)} mpg</Text>
                  </View>
                  {v.id === vehicleId ? <Text variant="body">✓</Text> : null}
                </Card>
              </Pressable>
            ))
          ) : (
            <Text variant="muted">No saved vehicles — enter MPG manually below.</Text>
          )}
          {!vehicleId ? (
            <Input label="Or enter MPG" value={customMpg} onChangeText={setCustomMpg} keyboardType="decimal-pad" placeholder="30" />
          ) : null}
        </View>

        <Card>
          <Input label="Seats (optional)" value={maxSeats} onChangeText={setMaxSeats} keyboardType="number-pad" placeholder="3" />
        </Card>

        <Button label="Confirm I'll drive" onPress={handleSubmit} loading={volunteer.isPending} disabled={!canSubmit} />
      </View>
    </Screen>
  );
}
