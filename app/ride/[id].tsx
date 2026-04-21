import { View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { Screen, Text, Card, Divider } from '@/components/ui';
import { useRide, useRideParticipants } from '@/hooks/useRides';
import { useSession } from '@/stores/session';

export default function RideDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: ride, isLoading } = useRide(id);
  const { data: participants } = useRideParticipants(id);
  const userId = useSession((s) => s.user?.id);

  if (isLoading || !ride) {
    return (
      <Screen>
        <Text variant="muted">Loading…</Text>
      </Screen>
    );
  }

  const amDriver = ride.driver_id === userId;

  return (
    <Screen scroll>
      <View className="gap-6">
        <View className="gap-2">
          <Text variant="label">{amDriver ? 'Driving' : 'Passenger'}</Text>
          <Text variant="display">{ride.dest_label}</Text>
          <Text variant="muted">Code: {ride.ride_code}</Text>
        </View>

        <Card className="gap-3">
          <View className="flex-row justify-between">
            <Text variant="muted">Distance</Text>
            <Text variant="body">{Number(ride.distance_mi).toFixed(1)} mi</Text>
          </View>
          <View className="flex-row justify-between">
            <Text variant="muted">MPG</Text>
            <Text variant="body">{Number(ride.mpg_snapshot).toFixed(0)}</Text>
          </View>
          <View className="flex-row justify-between">
            <Text variant="muted">Gas price</Text>
            <Text variant="body">${Number(ride.price_per_gal).toFixed(2)}/gal</Text>
          </View>
          <Divider />
          <View className="flex-row justify-between">
            <Text variant="label">Total</Text>
            <Text variant="title">${Number(ride.total_cost).toFixed(2)}</Text>
          </View>
        </Card>

        <View className="gap-3">
          <Text variant="label">Passengers</Text>
          {!participants || participants.length === 0 ? (
            <Text variant="muted">No passengers yet.</Text>
          ) : (
            participants.map((p) => (
              <Card key={p.passenger_id} className="flex-row items-center justify-between">
                <Text variant="body">{p.passenger.display_name ?? p.passenger.friend_code}</Text>
                <Text variant="body">${Number(p.share_amount).toFixed(2)}</Text>
              </Card>
            ))
          )}
        </View>
      </View>
    </Screen>
  );
}
