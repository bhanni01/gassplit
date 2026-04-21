import { FlatList, Pressable, View } from 'react-native';
import { Link, useRouter } from 'expo-router';
import { Screen, Text, Button, Card, Divider } from '@/components/ui';
import { useRides, useMyParticipations } from '@/hooks/useRides';
import { useSession } from '@/stores/session';

export default function RidesScreen() {
  const { data: rides, isLoading } = useRides();
  const { data: myShares } = useMyParticipations();
  const userId = useSession((s) => s.user?.id);
  const router = useRouter();

  return (
    <Screen padded={false}>
      <View className="px-6 pt-4 pb-3 flex-row items-center justify-between">
        <Text variant="display">Rides</Text>
      </View>

      <View className="px-6 flex-row gap-3 pb-4">
        <View className="flex-1">
          <Button label="Create" onPress={() => router.push('/ride/new')} />
        </View>
        <View className="flex-1">
          <Button label="Join" variant="secondary" onPress={() => router.push('/ride/join')} />
        </View>
      </View>

      <Divider />

      {isLoading ? (
        <View className="p-6">
          <Text variant="muted">Loading…</Text>
        </View>
      ) : !rides || rides.length === 0 ? (
        <View className="p-6 gap-3">
          <Text variant="title">No rides yet</Text>
          <Text variant="muted">Create your first ride or join one with a code.</Text>
        </View>
      ) : (
        <FlatList
          data={rides}
          keyExtractor={(r) => r.id}
          contentContainerStyle={{ padding: 24, gap: 12 }}
          renderItem={({ item }) => {
            const amDriver = item.driver_id === userId;
            const myShare = myShares?.[item.id];
            const amount = amDriver ? Number(item.total_cost) : (myShare ?? 0);
            const amountLabel = amDriver ? 'Total' : 'You owe';
            return (
              <Link href={{ pathname: '/ride/[id]', params: { id: item.id } }} asChild>
                <Pressable>
                  <Card className="gap-2">
                    <View className="flex-row items-center justify-between">
                      <Text variant="label">{amDriver ? 'Driving' : 'Passenger'}</Text>
                      <Text variant="muted">{item.ride_code}</Text>
                    </View>
                    <Text variant="title">{item.dest_label}</Text>
                    <Text variant="muted">
                      {new Date(item.scheduled_for).toLocaleString(undefined, {
                        weekday: 'short',
                        month: 'short',
                        day: 'numeric',
                        hour: 'numeric',
                        minute: '2-digit',
                      })}
                    </Text>
                    <View className="flex-row items-center justify-between">
                      <Text variant="muted">
                        {Number(item.distance_mi).toFixed(1)} mi · {Number(item.mpg_snapshot).toFixed(0)} mpg
                      </Text>
                      <View className="items-end">
                        <Text variant="muted" className="text-xs">{amountLabel}</Text>
                        <Text variant="body">${Math.ceil(amount)}</Text>
                      </View>
                    </View>
                  </Card>
                </Pressable>
              </Link>
            );
          }}
        />
      )}
    </Screen>
  );
}
