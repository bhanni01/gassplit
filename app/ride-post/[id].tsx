import { Alert, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Screen, Text, Card, Divider, Header, Button } from '@/components/ui';
import {
  useRidePost,
  useRidePostInterests,
  useMyInterests,
  useJoinRidePost,
  useLeaveRidePost,
  useCancelRidePost,
} from '@/hooks/useRidePosts';
import { useSession } from '@/stores/session';
import { calculateRideCost } from '@/lib/cost';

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

function tryCost(
  distance: number | null,
  mpg: number | null,
  price: number | null,
  passCount: number,
  extrasTotal: number,
) {
  if (!distance || !mpg || price === null || passCount < 1) return null;
  try {
    return calculateRideCost({
      distanceMi: distance,
      mpg,
      pricePerGal: price,
      passengerCount: passCount,
      extrasTotal,
    });
  } catch {
    return null;
  }
}

export default function RidePostDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: post, isLoading } = useRidePost(id);
  const { data: interests } = useRidePostInterests(id);
  const { data: myInterests } = useMyInterests();
  const join = useJoinRidePost();
  const leave = useLeaveRidePost();
  const cancel = useCancelRidePost();
  const userId = useSession((s) => s.user?.id);

  if (isLoading || !post) {
    return (
      <Screen header={<Header variant="back" />}>
        <Text variant="muted">Loading…</Text>
      </Screen>
    );
  }

  const amCreator = post.creator_id === userId;
  const amJoined = myInterests?.has(post.id) ?? false;
  const joinedCount = interests?.length ?? 0;
  const maxSeats = post.max_seats ?? 0;
  const seatsLeft = Math.max(0, maxSeats - joinedCount);

  const extrasTotal = Number(post.tolls_amount ?? 0) + Number(post.extras_amount ?? 0);

  // If I haven't joined and there's room, cost-if-I-join uses (joined + 1) passengers.
  // Otherwise, show the current split.
  const costForMe = tryCost(
    post.distance_mi,
    post.mpg,
    post.price_per_gal,
    amJoined || amCreator ? Math.max(joinedCount, 1) : joinedCount + 1,
    extrasTotal,
  );
  const currentCostPerRider = tryCost(post.distance_mi, post.mpg, post.price_per_gal, Math.max(joinedCount, 1), extrasTotal);
  const fullCostPerRider = maxSeats > 0 ? tryCost(post.distance_mi, post.mpg, post.price_per_gal, maxSeats, extrasTotal) : null;

  async function handleJoin() {
    try {
      await join.mutateAsync(post!.id);
    } catch (e: unknown) {
      Alert.alert('Could not join', e instanceof Error ? e.message : 'Unknown error');
    }
  }

  async function handleLeave() {
    try {
      await leave.mutateAsync(post!.id);
    } catch (e: unknown) {
      Alert.alert('Could not leave', e instanceof Error ? e.message : 'Unknown error');
    }
  }

  function handleCancel() {
    Alert.alert('Cancel post?', 'Friends will no longer see this post.', [
      { text: 'Keep it', style: 'cancel' },
      {
        text: 'Cancel post',
        style: 'destructive',
        onPress: async () => {
          try {
            await cancel.mutateAsync(post!.id);
            router.back();
          } catch (e: unknown) {
            Alert.alert('Could not cancel', e instanceof Error ? e.message : 'Unknown error');
          }
        },
      },
    ]);
  }

  return (
    <Screen scroll header={<Header variant="back" />}>
      <View className="gap-6">
        <View className="gap-2">
          <Text variant="label">Open ride</Text>
          <Text variant="display">
            {post.origin_label ? `${post.origin_label} → ` : ''}{post.dest_label}
          </Text>
          <Text variant="muted">
            {formatDateTime(post.scheduled_for)} · driver{' '}
            {amCreator ? 'you' : (post.creator.display_name ?? post.creator.friend_code)}
          </Text>
        </View>

        <Card className="gap-3">
          <View className="flex-row justify-between">
            <Text variant="muted">Distance</Text>
            <Text variant="body">{post.distance_mi ? `${Number(post.distance_mi).toFixed(1)} mi` : '—'}</Text>
          </View>
          <View className="flex-row justify-between">
            <Text variant="muted">MPG</Text>
            <Text variant="body">{post.mpg ? Number(post.mpg).toFixed(0) : '—'}</Text>
          </View>
          <View className="flex-row justify-between">
            <Text variant="muted">Gas price</Text>
            <Text variant="body">{post.price_per_gal !== null ? `$${Number(post.price_per_gal).toFixed(2)}/gal` : '—'}</Text>
          </View>
          {Number(post.tolls_amount ?? 0) > 0 ? (
            <View className="flex-row justify-between">
              <Text variant="muted">Tolls</Text>
              <Text variant="body">${Math.ceil(Number(post.tolls_amount))}</Text>
            </View>
          ) : null}
          {Number(post.extras_amount ?? 0) > 0 ? (
            <View className="flex-row justify-between">
              <Text variant="muted">Extras</Text>
              <Text variant="body">${Math.ceil(Number(post.extras_amount))}</Text>
            </View>
          ) : null}
          <Divider />
          <View className="flex-row justify-between">
            <Text variant="muted">Seats</Text>
            <Text variant="body">{joinedCount} / {maxSeats} filled · {seatsLeft} left</Text>
          </View>
          {currentCostPerRider ? (
            <View className="flex-row justify-between">
              <Text variant="muted">Current cost each</Text>
              <Text variant="body">${currentCostPerRider.perPassenger}</Text>
            </View>
          ) : null}
          {fullCostPerRider ? (
            <View className="flex-row justify-between">
              <Text variant="muted">Cost if full</Text>
              <Text variant="body">${fullCostPerRider.perPassenger}</Text>
            </View>
          ) : null}
          {!amCreator && !amJoined && costForMe ? (
            <>
              <Divider />
              <View className="flex-row justify-between">
                <Text variant="label">Your cost if you join</Text>
                <Text variant="title">${costForMe.perPassenger}</Text>
              </View>
            </>
          ) : null}
          {amJoined && costForMe ? (
            <>
              <Divider />
              <View className="flex-row justify-between">
                <Text variant="label">You owe</Text>
                <Text variant="title">${costForMe.perPassenger}</Text>
              </View>
            </>
          ) : null}
          {amCreator && currentCostPerRider ? (
            <>
              <Divider />
              <View className="flex-row justify-between">
                <Text variant="label">You collect</Text>
                <Text variant="title">${currentCostPerRider.perPassenger * joinedCount}</Text>
              </View>
              {fullCostPerRider && joinedCount < maxSeats ? (
                <View className="flex-row justify-between">
                  <Text variant="muted">If fully booked</Text>
                  <Text variant="body">${fullCostPerRider.perPassenger * maxSeats}</Text>
                </View>
              ) : null}
            </>
          ) : null}
        </Card>

        {post.notes ? (
          <Card>
            <Text variant="body">{post.notes}</Text>
          </Card>
        ) : null}

        <View className="gap-3">
          <Text variant="label">In the ride ({joinedCount})</Text>
          {joinedCount === 0 ? (
            <Text variant="muted">No one has joined yet.</Text>
          ) : (
            (interests ?? []).map((i) => (
              <Card key={i.user_id} className="flex-row items-center justify-between">
                <Text variant="body">{i.user.display_name ?? i.user.friend_code}</Text>
                <Text variant="muted">{i.user.friend_code}</Text>
              </Card>
            ))
          )}
        </View>

        {amCreator ? (
          <Button label="Cancel post" variant="ghost" onPress={handleCancel} />
        ) : amJoined ? (
          <Button label="Leave ride" variant="secondary" onPress={handleLeave} loading={leave.isPending} />
        ) : seatsLeft === 0 ? (
          <Button label="Ride is full" variant="secondary" disabled />
        ) : (
          <Button
            label={costForMe ? `Join · $${costForMe.perPassenger}` : 'Join ride'}
            onPress={handleJoin}
            loading={join.isPending}
          />
        )}
      </View>
    </Screen>
  );
}
