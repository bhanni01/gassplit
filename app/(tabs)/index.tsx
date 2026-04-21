import { Pressable, ScrollView, View } from 'react-native';
import { Link, useRouter } from 'expo-router';
import { Screen, Text, Button, Card, Divider } from '@/components/ui';
import { useRides, useMyParticipations } from '@/hooks/useRides';
import { useRidePosts, useMyInterests, type RidePostWithCreator } from '@/hooks/useRidePosts';
import { useSession } from '@/stores/session';
import { calculateRideCost } from '@/lib/cost';

function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function postCostForViewer(
  distance: number | null,
  mpg: number | null,
  price: number | null,
  joinedCount: number,
  amJoined: boolean,
  amCreator: boolean,
  extrasTotal: number,
): number | null {
  if (!distance || !mpg || price === null) return null;
  const passCount = amJoined || amCreator ? Math.max(joinedCount, 1) : joinedCount + 1;
  try {
    return calculateRideCost({
      distanceMi: distance,
      mpg,
      pricePerGal: price,
      passengerCount: passCount,
      extrasTotal,
    }).perPassenger;
  } catch {
    return null;
  }
}

type OpenPostCardProps = {
  post: RidePostWithCreator;
  amCreator: boolean;
  amJoined: boolean;
};

function OpenPostCard({ post: p, amCreator, amJoined }: OpenPostCardProps) {
  const seatsLeft = Math.max(0, (p.max_seats ?? 0) - p.joined_count);
  const extrasTotal = Number(p.tolls_amount ?? 0) + Number(p.extras_amount ?? 0);
  const costEach = postCostForViewer(
    p.distance_mi, p.mpg, p.price_per_gal,
    p.joined_count, amJoined, amCreator, extrasTotal,
  );
  const collecting = amCreator && costEach !== null ? costEach * p.joined_count : null;
  const amountLabel = amCreator
    ? 'You collect'
    : amJoined
      ? 'You owe'
      : seatsLeft > 0
        ? 'If you join'
        : 'Cost each';
  const amountValue = amCreator ? collecting : costEach;

  return (
    <Link href={{ pathname: '/ride-post/[id]', params: { id: p.id } }} asChild>
      <Pressable>
        <Card className="gap-2">
          <View className="flex-row items-center justify-between">
            <Text variant="label">{amCreator ? 'Open ride (yours)' : 'Open ride'}</Text>
            <Text variant="muted">
              {amCreator ? 'driver' : (p.creator.display_name ?? p.creator.friend_code)}
            </Text>
          </View>
          <Text variant="title">
            {p.origin_label ? `${p.origin_label} → ` : ''}{p.dest_label}
          </Text>
          <Text variant="muted">{formatDateTime(p.scheduled_for)}</Text>
          <View className="flex-row items-center justify-between">
            <Text variant="muted">
              {p.joined_count} / {p.max_seats ?? '—'} seats
              {seatsLeft > 0 ? ` · ${seatsLeft} left` : ' · full'}
            </Text>
            {amountValue !== null ? (
              <View className="items-end">
                <Text variant="muted" className="text-xs">{amountLabel}</Text>
                <Text variant="body">${amountValue}</Text>
              </View>
            ) : null}
          </View>
          {p.notes ? <Text variant="muted">{p.notes}</Text> : null}
        </Card>
      </Pressable>
    </Link>
  );
}

export default function RidesScreen() {
  const { data: rides, isLoading } = useRides();
  const { data: myShares } = useMyParticipations();
  const { data: posts } = useRidePosts();
  const { data: myInterests } = useMyInterests();
  const userId = useSession((s) => s.user?.id);
  const router = useRouter();

  const friendOpenPosts = (posts ?? []).filter((p) => p.creator_id !== userId);
  const myOpenPosts = (posts ?? []).filter((p) => p.creator_id === userId);
  const hasYourContent = (rides && rides.length > 0) || myOpenPosts.length > 0;

  return (
    <Screen padded={false}>
      <View className="px-6 pt-4 pb-3">
        <Text variant="display">Rides</Text>
      </View>

      <View className="px-6 flex-row gap-2 pb-4">
        <View className="flex-1">
          <Button label="Create" onPress={() => router.push('/ride/new')} />
        </View>
        <View className="flex-1">
          <Button label="Join" variant="secondary" onPress={() => router.push('/ride/join')} />
        </View>
        <View className="flex-1">
          <Button label="Post open" variant="secondary" onPress={() => router.push('/ride-post/new')} />
        </View>
      </View>

      <Divider />

      <ScrollView contentContainerStyle={{ paddingBottom: 24 }}>
        {friendOpenPosts.length > 0 ? (
          <>
            <View className="px-6 pt-4 pb-1">
              <Text variant="label">Open rides</Text>
            </View>
            <View className="px-6 py-3 gap-2">
              {friendOpenPosts.map((p) => (
                <OpenPostCard
                  key={p.id}
                  post={p}
                  amCreator={false}
                  amJoined={myInterests?.has(p.id) ?? false}
                />
              ))}
            </View>
            <Divider />
          </>
        ) : null}

        <View className="px-6 pt-4 pb-1">
          <Text variant="label">Your rides</Text>
        </View>

        {isLoading ? (
          <View className="px-6 py-4"><Text variant="muted">Loading…</Text></View>
        ) : !hasYourContent ? (
          <View className="px-6 py-4 gap-2">
            <Text variant="muted">No rides yet. Create one, post an open ride, or join with a code.</Text>
          </View>
        ) : (
          <View className="px-6 py-3 gap-2">
            {myOpenPosts.map((p) => (
              <OpenPostCard key={p.id} post={p} amCreator={true} amJoined={false} />
            ))}
            {(rides ?? []).map((item) => {
              const amDriver = item.driver_id === userId;
              const myShare = myShares?.[item.id];
              const amount = amDriver ? Number(item.total_cost) : (myShare ?? 0);
              const amountLabel = amDriver ? 'Total' : 'You owe';
              return (
                <Link key={item.id} href={{ pathname: '/ride/[id]', params: { id: item.id } }} asChild>
                  <Pressable>
                    <Card className="gap-2">
                      <View className="flex-row items-center justify-between">
                        <Text variant="label">{amDriver ? 'Driving' : 'Passenger'}</Text>
                        <Text variant="muted">{item.ride_code}</Text>
                      </View>
                      <Text variant="title">
                        {item.origin_label ? `${item.origin_label} → ` : ''}{item.dest_label}
                      </Text>
                      <Text variant="muted">{formatDateTime(item.scheduled_for)}</Text>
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
            })}
          </View>
        )}
      </ScrollView>
    </Screen>
  );
}
