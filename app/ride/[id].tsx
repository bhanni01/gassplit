import { Alert, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Screen, Text, Card, Divider, Header, Button } from '@/components/ui';
import { useRide, useRideParticipants, useDeleteRide } from '@/hooks/useRides';
import { useSession } from '@/stores/session';

function formatDateTime(iso: string): string {
  try {
    return new Date(iso).toLocaleString(undefined, {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export default function RideDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: ride, isLoading } = useRide(id);
  const { data: participants } = useRideParticipants(id);
  const userId = useSession((s) => s.user?.id);
  const deleteRide = useDeleteRide();

  if (isLoading || !ride) {
    return (
      <Screen header={<Header variant="back" />}>
        <Text variant="muted">Loading…</Text>
      </Screen>
    );
  }

  const amDriver = ride.driver_id === userId;

  function handleEdit() {
    router.push({ pathname: '/ride/edit/[id]', params: { id } });
  }

  function handleDelete() {
    Alert.alert('Delete ride?', 'This cannot be undone. Passengers will no longer see it.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteRide.mutateAsync(id);
            router.back();
          } catch (e: unknown) {
            Alert.alert('Could not delete', e instanceof Error ? e.message : 'Unknown error');
          }
        },
      },
    ]);
  }

  return (
    <Screen scroll header={<Header variant="back" />}>
      <View className="gap-6">
        <View className="gap-2">
          <Text variant="label">{amDriver ? 'Driving' : 'Passenger'}</Text>
          <Text variant="display">
            {ride.origin_label ? `${ride.origin_label} → ` : ''}{ride.dest_label}
          </Text>
          <Text variant="muted">{formatDateTime(ride.scheduled_for)} · Code {ride.ride_code}</Text>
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
          {Number(ride.tolls_amount) > 0 ? (
            <View className="flex-row justify-between">
              <Text variant="muted">Tolls</Text>
              <Text variant="body">${Math.ceil(Number(ride.tolls_amount))}</Text>
            </View>
          ) : null}
          {Number(ride.extras_amount) > 0 ? (
            <View className="flex-row justify-between">
              <Text variant="muted">Extras</Text>
              <Text variant="body">${Math.ceil(Number(ride.extras_amount))}</Text>
            </View>
          ) : null}
          <Divider />
          <View className="flex-row justify-between">
            <Text variant="label">Total</Text>
            <Text variant="title">${Math.ceil(Number(ride.total_cost))}</Text>
          </View>
          {!amDriver ? (() => {
            const mine = participants?.find((p) => p.passenger_id === userId);
            if (!mine) return null;
            return (
              <View className="flex-row justify-between">
                <Text variant="label">You owe</Text>
                <Text variant="title">${Math.ceil(Number(mine.share_amount))}</Text>
              </View>
            );
          })() : null}
        </Card>

        <View className="gap-3">
          <Text variant="label">Passengers</Text>
          {!participants || participants.length === 0 ? (
            <Text variant="muted">No passengers yet.</Text>
          ) : (
            participants.map((p) => (
              <Card key={p.passenger_id} className="flex-row items-center justify-between">
                <Text variant="body">{p.passenger.display_name ?? p.passenger.friend_code}</Text>
                <Text variant="body">${Math.ceil(Number(p.share_amount))}</Text>
              </Card>
            ))
          )}
        </View>

        {amDriver ? (
          <View className="gap-2">
            <Button label="Edit ride" onPress={handleEdit} />
            <Button label="Delete ride" variant="ghost" onPress={handleDelete} />
          </View>
        ) : null}
      </View>
    </Screen>
  );
}
