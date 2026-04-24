import { Alert, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Screen, Text, Card, Divider, Header, Button, Badge, Avatar, type BadgeVariant } from '@/components/ui';

const ACCENT = '#60B0F0';
const COLLECT_COLOR = '#9B9E39';
const OWE_COLOR = '#EF0802';
import {
  useRidePost,
  useRidePostInterests,
  useMyInterests,
  useJoinRidePost,
  useLeaveRidePost,
  useCancelRidePost,
  useAcceptInvitation,
  useDeclineInvitation,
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

function errMsg(e: unknown): string {
  if (e instanceof Error) return e.message;
  if (e && typeof e === 'object' && 'message' in e) {
    const m = (e as { message: unknown }).message;
    if (typeof m === 'string' && m.length > 0) return m;
  }
  return 'Unknown error';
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
  const accept = useAcceptInvitation();
  const decline = useDeclineInvitation();
  const userId = useSession((s) => s.user?.id);

  if (isLoading || !post) {
    return (
      <Screen header={<Header variant="back" />}>
        <Text variant="muted">Loading…</Text>
      </Screen>
    );
  }

  const myStatus = myInterests?.[post.id]?.status; // 'accepted' | 'pending' | undefined
  const amCreator = post.creator_id === userId;
  const amJoined = myStatus === 'accepted';
  const amInvited = myStatus === 'pending';
  const accepted = (interests ?? []).filter((i) => i.status === 'accepted');
  const pending = (interests ?? []).filter((i) => i.status === 'pending');
  const passengers = accepted.filter((i) => i.role === 'passenger');
  const drivers = accepted.filter((i) => i.role === 'driver');
  const isDriverMode = post.kind === 'passengers_wanted';
  const maxSeats = post.max_seats ?? 0;
  const seatsLeft = Math.max(0, maxSeats - passengers.length);

  const extrasTotal = Number(post.tolls_amount ?? 0) + Number(post.extras_amount ?? 0);

  // Cost is only shown once MPG is known. On driver_wanted posts this means
  // a driver has volunteered (their MPG is persisted on the post).
  const mpgForCost = post.mpg;
  const mpgKnown = mpgForCost !== null && mpgForCost !== undefined;

  // Cost splits across passengers only — drivers don't pay.
  const myRole = (interests ?? []).find((i) => i.user_id === userId)?.role;
  const amPassenger = amJoined && myRole === 'passenger';
  const amDriver = isDriverMode ? amCreator : myRole === 'driver';

  const costForMe = tryCost(
    post.distance_mi,
    mpgForCost,
    post.price_per_gal,
    amPassenger ? Math.max(passengers.length, 1) : passengers.length + 1,
    extrasTotal,
  );
  const currentCostPerRider = tryCost(post.distance_mi, mpgForCost, post.price_per_gal, Math.max(passengers.length, 1), extrasTotal);
  const fullCostPerRider = isDriverMode && maxSeats > 0
    ? tryCost(post.distance_mi, mpgForCost, post.price_per_gal, maxSeats, extrasTotal)
    : null;

  async function joinAsPassenger() {
    try {
      await join.mutateAsync({ postId: post!.id, role: 'passenger' });
    } catch (e: unknown) {
      Alert.alert('Could not join', errMsg(e));
    }
  }

  function handleJoin() {
    // If the post has a driver (or is driver-mode where the creator drives),
    // the only available role is passenger — skip the alert.
    if (isDriverMode || drivers.length > 0) {
      joinAsPassenger();
      return;
    }
    Alert.alert('Join as…', 'Are you joining as a passenger or offering to drive?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Passenger', onPress: joinAsPassenger },
      {
        text: "I'll drive",
        onPress: () => router.push({ pathname: '/ride-post/volunteer/[id]', params: { id: post!.id } }),
      },
    ]);
  }

  async function handleLeave() {
    try {
      await leave.mutateAsync(post!.id);
    } catch (e: unknown) {
      Alert.alert('Could not leave', errMsg(e));
    }
  }

  async function handleAccept() {
    try {
      await accept.mutateAsync(post!.id);
    } catch (e: unknown) {
      Alert.alert('Could not accept', errMsg(e));
    }
  }

  async function handleDecline() {
    try {
      await decline.mutateAsync(post!.id);
      router.back();
    } catch (e: unknown) {
      Alert.alert('Could not decline', errMsg(e));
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
            Alert.alert('Could not cancel', errMsg(e));
          }
        },
      },
    ]);
  }

  const byLine = isDriverMode
    ? `driver ${amCreator ? 'you' : (post.creator.display_name ?? post.creator.friend_code)}`
    : `posted by ${amCreator ? 'you' : (post.creator.display_name ?? post.creator.friend_code)}`;

  const hasDriver = isDriverMode || drivers.length > 0;
  const topBadge: BadgeVariant = amDriver
    ? 'driver'
    : amPassenger
      ? 'passenger'
      : amInvited
        ? 'pending'
        : hasDriver
          ? 'open'
          : 'planning';

  const showCostCard = (post.distance_mi !== null && post.distance_mi !== undefined)
    || post.price_per_gal !== null;

  return (
    <Screen scroll header={<Header variant="back" />}>
      <View className="gap-6">
        <View className="gap-2">
          <Badge variant={topBadge} />
          <Text variant="display">
            {post.origin_label ? `${post.origin_label} → ` : ''}{post.dest_label}
          </Text>
          <Text variant="muted">{formatDateTime(post.scheduled_for)} · {byLine}</Text>
        </View>

        {showCostCard ? (
          <Card className="gap-3">
            <View className="flex-row items-center justify-between">
              <Text variant="muted">Code</Text>
              <Text variant="title" style={{ letterSpacing: 2, fontFamily: 'Courier' }}>
                {post.ride_code}
              </Text>
            </View>
            <Divider />
            <View className="flex-row justify-between">
              <Text variant="muted">Distance</Text>
              <Text variant="body">{post.distance_mi ? `${Number(post.distance_mi).toFixed(1)} mi` : '—'}</Text>
            </View>
            <View className="flex-row justify-between">
              <Text variant="muted">MPG</Text>
              <Text variant="body">
                {mpgKnown ? Number(mpgForCost).toFixed(0) : 'TBD (waiting for driver)'}
              </Text>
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
            {isDriverMode ? (
              <View className="flex-row justify-between">
                <Text variant="muted">Seats</Text>
                <Text variant="body">{passengers.length} / {maxSeats} filled · {seatsLeft} left</Text>
              </View>
            ) : (
              <View className="flex-row justify-between">
                <Text variant="muted">Going</Text>
                <Text variant="body">{passengers.length}</Text>
              </View>
            )}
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
            {!mpgKnown && !isDriverMode ? (
              <Text variant="muted">Cost is locked in once a driver volunteers.</Text>
            ) : null}
            {!amCreator && !amJoined && !amInvited && costForMe ? (
              <>
                <Divider />
                <View className="flex-row items-center justify-between">
                  <Text variant="label">Your cost if you join</Text>
                  <Text variant="title" style={{ color: ACCENT }}>
                    ${costForMe.perPassenger}
                  </Text>
                </View>
              </>
            ) : null}
            {amInvited && costForMe ? (
              <>
                <Divider />
                <View className="flex-row items-center justify-between">
                  <Text variant="label">Your share if you accept</Text>
                  <Text variant="title" style={{ color: ACCENT }}>
                    ${costForMe.perPassenger}
                  </Text>
                </View>
              </>
            ) : null}
            {amPassenger && costForMe ? (
              <>
                <Divider />
                <View className="flex-row items-center justify-between">
                  <Text variant="label">You owe</Text>
                  <Text variant="title" style={{ color: OWE_COLOR }}>
                    ${costForMe.perPassenger}
                  </Text>
                </View>
              </>
            ) : null}
            {amDriver && currentCostPerRider ? (
              <>
                <Divider />
                <View className="flex-row items-center justify-between">
                  <Text variant="label">You collect</Text>
                  <Text variant="title" style={{ color: COLLECT_COLOR }}>
                    ${currentCostPerRider.perPassenger * passengers.length}
                  </Text>
                </View>
                {fullCostPerRider && passengers.length < maxSeats ? (
                  <View className="flex-row justify-between">
                    <Text variant="muted">If fully booked</Text>
                    <Text variant="body">${fullCostPerRider.perPassenger * maxSeats}</Text>
                  </View>
                ) : null}
              </>
            ) : null}
          </Card>
        ) : (
          <Card className="gap-3">
            <View className="flex-row items-center justify-between">
              <Text variant="muted">Code</Text>
              <Text variant="title" style={{ letterSpacing: 2, fontFamily: 'Courier' }}>
                {post.ride_code}
              </Text>
            </View>
            <Divider />
            <Text variant="muted">Cost will be set once someone offers to drive.</Text>
          </Card>
        )}

        {post.notes ? (
          <Card>
            <Text variant="body">{post.notes}</Text>
          </Card>
        ) : null}

        {drivers.length > 0 ? (
          <View className="gap-3">
            <Text variant="label">Drivers ({drivers.length})</Text>
            {drivers.map((i) => (
              <Card key={i.user_id} className="flex-row items-center gap-3">
                <Avatar url={i.user.avatar_url} name={i.user.display_name} seed={i.user_id} size={40} />
                <View className="flex-1">
                  <Text variant="body">{i.user.display_name ?? 'Driver'}</Text>
                  <Text variant="muted">@{i.user.friend_code}</Text>
                </View>
                <Badge variant="driver" />
              </Card>
            ))}
          </View>
        ) : null}

        <View className="gap-3">
          <Text variant="label">Going ({passengers.length})</Text>
          {passengers.length === 0 ? (
            <Text variant="muted">No one is going yet.</Text>
          ) : (
            passengers.map((i) => (
              <Card key={i.user_id} className="flex-row items-center gap-3">
                <Avatar url={i.user.avatar_url} name={i.user.display_name} seed={i.user_id} size={40} />
                <View className="flex-1">
                  <Text variant="body">{i.user.display_name ?? 'Passenger'}</Text>
                  <Text variant="muted">@{i.user.friend_code}</Text>
                </View>
                <Badge variant="passenger" />
              </Card>
            ))
          )}
        </View>

        {amCreator && pending.length > 0 ? (
          <View className="gap-3">
            <Text variant="label">Invited ({pending.length})</Text>
            {pending.map((i) => (
              <Card key={i.user_id} className="flex-row items-center justify-between">
                <Text variant="body">{i.user.display_name ?? i.user.friend_code}</Text>
                <Text variant="muted">pending</Text>
              </Card>
            ))}
          </View>
        ) : null}

        {amCreator || amJoined ? (
          <Button
            label="Open chat"
            variant="secondary"
            onPress={() => router.push({ pathname: '/ride-post/chat/[id]', params: { id: post!.id } })}
          />
        ) : null}

        {amCreator ? (
          <View className="gap-2">
            {!isDriverMode && drivers.length === 0 ? (
              <Button
                label="Request a driver"
                onPress={() => router.push({ pathname: '/ride-post/request-driver/[id]', params: { id: post!.id } })}
              />
            ) : null}
            <Button label="Cancel post" variant="ghost" onPress={handleCancel} />
          </View>
        ) : amInvited ? (
          <View className="gap-2">
            <Button
              label={costForMe ? `Accept invite · $${costForMe.perPassenger}` : 'Accept invite'}
              onPress={handleAccept}
              loading={accept.isPending}
            />
            <Button label="Decline" variant="secondary" onPress={handleDecline} loading={decline.isPending} />
          </View>
        ) : amJoined ? (
          <Button label="Leave ride" variant="secondary" onPress={handleLeave} loading={leave.isPending} />
        ) : isDriverMode && seatsLeft === 0 ? (
          <Button label="Ride is full" variant="secondary" disabled />
        ) : (
          <Button
            label={
              isDriverMode
                ? (costForMe ? `Join · $${costForMe.perPassenger}` : 'Join ride')
                : 'Join…'
            }
            onPress={handleJoin}
            loading={join.isPending}
          />
        )}
      </View>
    </Screen>
  );
}
