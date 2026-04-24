import { useState } from 'react';
import { Alert, Pressable, ScrollView, View } from 'react-native';
import { Link, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Screen, Text, Button, Card, Divider, Badge, AvatarStack, type BadgeVariant } from '@/components/ui';
import { useRides, useMyParticipations } from '@/hooks/useRides';
import {
  useRidePosts,
  useMyInterests,
  useMyInvitations,
  useAcceptInvitation,
  useDeclineInvitation,
  type RidePostWithCreator,
  type MyInvitation,
} from '@/hooks/useRidePosts';
import { useVehicles } from '@/hooks/useVehicles';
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

type ConfirmedRideRowProps = {
  item: {
    id: string;
    driver_id: string;
    ride_code: string;
    origin_label: string | null;
    dest_label: string;
    scheduled_for: string;
    distance_mi: number;
    mpg_snapshot: number;
    price_per_gal: number;
    total_cost: number;
    tolls_amount: number;
    extras_amount: number;
    driver: { id: string; display_name: string | null; avatar_url: string | null };
    passengers: { id: string; display_name: string | null; avatar_url: string | null }[];
  };
  amDriver: boolean;
  myShare: number | undefined;
};

function ConfirmedRideRow({ item, amDriver, myShare }: ConfirmedRideRowProps) {
  const amount = amDriver ? Number(item.total_cost) : (myShare ?? 0);
  const amountLabel = amDriver ? 'You collect' : 'You owe';
  const amountColor = amDriver ? COLLECT_COLOR : OWE_COLOR;
  const tolls = Number(item.tolls_amount ?? 0);
  const extras = Number(item.extras_amount ?? 0);
  const breakdown = renderBreakdown(item.distance_mi, item.mpg_snapshot, item.price_per_gal, tolls, extras);

  const people = [
    { id: item.driver.id, name: item.driver.display_name, avatarUrl: item.driver.avatar_url },
    ...item.passengers.map((p) => ({
      id: p.id,
      name: p.display_name,
      avatarUrl: p.avatar_url,
    })),
  ];

  return (
    <Link href={{ pathname: '/ride/[id]', params: { id: item.id } }} asChild>
      <Pressable>
        <Card className="gap-2">
          <View className="flex-row items-center justify-between">
            <Badge variant={amDriver ? 'driver' : 'passenger'} />
            <AvatarStack items={people} size={26} />
          </View>
          <Text variant="title">
            {item.origin_label ? `${item.origin_label} → ` : ''}{item.dest_label}
          </Text>
          <Text variant="muted">
            {formatDateTime(item.scheduled_for)} · driver {item.driver.display_name ?? 'friend'}
          </Text>
          <View className="flex-row items-center justify-between">
            <Text variant="muted">
              {Number(item.distance_mi).toFixed(1)} mi · {Number(item.mpg_snapshot).toFixed(0)} mpg
            </Text>
            <View className="items-end">
              <Text variant="muted" className="text-xs">{amountLabel}</Text>
              <Text style={{ color: amountColor, fontWeight: '700' }}>
                ${Math.ceil(amount)}
              </Text>
            </View>
          </View>
          {breakdown ? <Text variant="muted" className="text-xs">{breakdown}</Text> : null}
        </Card>
      </Pressable>
    </Link>
  );
}

type OpenPostCardProps = {
  post: RidePostWithCreator;
  amCreator: boolean;
  amJoined: boolean;
  myRole?: 'passenger' | 'driver';
};

function renderBreakdown(
  distance: number | null,
  mpg: number | null,
  price: number | null,
  tolls: number,
  extras: number,
): string | null {
  if (!distance || !mpg || price === null) {
    return tolls > 0 || extras > 0
      ? [tolls > 0 ? `Tolls $${Math.ceil(tolls)}` : null, extras > 0 ? `Extras $${Math.ceil(extras)}` : null]
          .filter(Boolean)
          .join(' · ')
      : null;
  }
  const gas = (distance / mpg) * price;
  const parts = [`Gas $${Math.ceil(gas)}`];
  if (tolls > 0) parts.push(`Tolls $${Math.ceil(tolls)}`);
  if (extras > 0) parts.push(`Extras $${Math.ceil(extras)}`);
  return parts.join(' · ');
}

function OpenPostCard({ post: p, amCreator, amJoined, myRole }: OpenPostCardProps) {
  const isDriverMode = p.kind === 'passengers_wanted';
  const seatsLeft = Math.max(0, (p.max_seats ?? 0) - p.joined_count);
  const tolls = Number(p.tolls_amount ?? 0);
  const extras = Number(p.extras_amount ?? 0);
  const extrasTotal = tolls + extras;
  const costEach = postCostForViewer(
    p.distance_mi, p.mpg, p.price_per_gal,
    p.joined_count, amJoined, amCreator, extrasTotal,
  );

  const isMember = amCreator || amJoined;
  const isSettled = isDriverMode || p.has_driver;
  const amDriver = (isDriverMode && amCreator) || myRole === 'driver';
  const collecting = amDriver && costEach !== null ? costEach * p.joined_count : null;

  const amountLabel = amDriver
    ? 'You collect'
    : amJoined
      ? 'You owe'
      : isDriverMode && seatsLeft === 0
        ? 'Cost each'
        : 'If you join';
  const amountValue = amDriver ? collecting : costEach;
  const amountColor = amDriver
    ? COLLECT_COLOR
    : amJoined
      ? OWE_COLOR
      : !isDriverMode || seatsLeft > 0
        ? ACCENT
        : undefined;

  const badgeVariant: BadgeVariant = !isMember
    ? 'open'
    : !isSettled
      ? 'planning'
      : amDriver
        ? 'driver'
        : 'passenger';

  const breakdown = renderBreakdown(p.distance_mi, p.mpg, p.price_per_gal, tolls, extras);

  // Avatars of everyone going. For passengers_wanted posts, the creator IS
  // the driver and isn't in interests — add them at the front of the stack.
  const people = isDriverMode
    ? [
        { id: p.creator.id, name: p.creator.display_name, avatarUrl: p.creator.avatar_url },
        ...(p.going ?? []).map((u) => ({ id: u.id, name: u.display_name, avatarUrl: u.avatar_url })),
      ]
    : (p.going ?? []).map((u) => ({ id: u.id, name: u.display_name, avatarUrl: u.avatar_url }));

  const byLine = amCreator
    ? 'posted by you'
    : `posted by ${p.creator.display_name ?? p.creator.friend_code}`;

  return (
    <Link href={{ pathname: '/ride-post/[id]', params: { id: p.id } }} asChild>
      <Pressable>
        <Card className="gap-2">
          <View className="flex-row items-center justify-between">
            <Badge variant={badgeVariant} />
            <AvatarStack items={people} size={26} />
          </View>
          <Text variant="title">
            {p.origin_label ? `${p.origin_label} → ` : ''}{p.dest_label}
          </Text>
          <Text variant="muted">{formatDateTime(p.scheduled_for)} · {byLine}</Text>
          <View className="flex-row items-center justify-between">
            {isDriverMode ? (
              <Text variant="muted">
                {p.joined_count} / {p.max_seats ?? '—'} seats
                {seatsLeft > 0 ? ` · ${seatsLeft} left` : ' · full'}
              </Text>
            ) : (
              <Text variant="muted">
                {p.joined_count} going{costEach === null ? ' · cost TBD' : ''}
              </Text>
            )}
            {amountValue !== null ? (
              <View className="items-end">
                <Text variant="muted" className="text-xs">{amountLabel}</Text>
                <Text
                  style={amountColor ? { color: amountColor, fontWeight: '700' } : undefined}
                  variant={amountColor ? undefined : 'body'}
                >
                  ${amountValue}
                </Text>
              </View>
            ) : null}
          </View>
          {breakdown ? <Text variant="muted" className="text-xs">{breakdown}</Text> : null}
          {p.notes ? <Text variant="muted">{p.notes}</Text> : null}
        </Card>
      </Pressable>
    </Link>
  );
}

function InvitationCard({ invitation }: { invitation: MyInvitation }) {
  const router = useRouter();
  const { data: myVehicles } = useVehicles();
  const p = invitation.post;
  const isDriveRequest = invitation.role === 'driver';
  const extrasTotal = Number(p.tolls_amount ?? 0) + Number(p.extras_amount ?? 0);
  const passCount = invitation.accepted_count + (isDriveRequest ? 0 : 1); // driver accept adds 0 passengers
  const costEach = !isDriveRequest && p.mpg && p.distance_mi && p.price_per_gal !== null
    ? (() => {
        try {
          return calculateRideCost({
            distanceMi: p.distance_mi,
            mpg: p.mpg,
            pricePerGal: p.price_per_gal,
            passengerCount: passCount,
            extrasTotal,
          }).perPassenger;
        } catch {
          return null;
        }
      })()
    : null;

  // For drive requests: estimate what the driver would collect using their
  // first saved vehicle's MPG. `passCount` is the number of passengers at
  // the moment of viewing (accepting as driver doesn't add passengers).
  const estVehicle = isDriveRequest ? myVehicles?.[0] : undefined;
  const estCollection = isDriveRequest
    && estVehicle
    && p.distance_mi
    && p.price_per_gal !== null
    && passCount > 0
    ? (() => {
        try {
          const r = calculateRideCost({
            distanceMi: p.distance_mi,
            mpg: estVehicle.mpg,
            pricePerGal: p.price_per_gal,
            passengerCount: passCount,
            extrasTotal,
          });
          return r.perPassenger * passCount;
        } catch {
          return null;
        }
      })()
    : null;
  const estVehicleLabel = estVehicle
    ? (estVehicle.nickname ?? (`${estVehicle.year ?? ''} ${estVehicle.make ?? ''} ${estVehicle.model ?? ''}`.trim() || 'your car'))
    : null;

  const accept = useAcceptInvitation();
  const decline = useDeclineInvitation();

  function handleAccept() {
    if (isDriveRequest) {
      // Driver invites accept via the volunteer flow (need MPG).
      router.push({ pathname: '/ride-post/volunteer/[id]', params: { id: p.id } });
      return;
    }
    (async () => {
      try {
        await accept.mutateAsync(p.id);
      } catch (e: unknown) {
        Alert.alert('Could not accept', e instanceof Error ? e.message : 'Unknown error');
      }
    })();
  }
  async function handleDecline() {
    try {
      await decline.mutateAsync(p.id);
    } catch (e: unknown) {
      Alert.alert('Could not decline', e instanceof Error ? e.message : 'Unknown error');
    }
  }

  const subLabel = isDriveRequest ? 'Drive request' : 'Passenger invite';

  return (
    <Card className="gap-2">
      <View className="flex-row items-center justify-between">
        <View className="flex-row items-center gap-2">
          <Badge variant="pending" />
          <Text variant="muted">{subLabel}</Text>
        </View>
        <Text variant="muted">{p.creator.display_name ?? p.creator.friend_code}</Text>
      </View>
      <Text variant="title">
        {p.origin_label ? `${p.origin_label} → ` : ''}{p.dest_label}
      </Text>
      <Text variant="muted">{formatDateTime(p.scheduled_for)}</Text>
      {isDriveRequest ? (
        <>
          <Text variant="muted">
            {passCount > 0 ? `${passCount} going` : 'No passengers yet'}
            {p.distance_mi ? ` · ${Number(p.distance_mi).toFixed(1)} mi` : ''}
          </Text>
          {estCollection !== null ? (
            <View className="flex-row items-center justify-between">
              <View>
                <Text variant="label">You'd collect</Text>
                <Text variant="muted" className="text-xs">
                  with {estVehicleLabel} · {Number(estVehicle!.mpg).toFixed(0)} mpg
                </Text>
              </View>
              <Text variant="title">~${estCollection}</Text>
            </View>
          ) : !estVehicle ? (
            <Text variant="muted">Collection depends on your car — add one to get an estimate.</Text>
          ) : (
            <Text variant="muted">Collection depends on distance + gas price — not set yet.</Text>
          )}
        </>
      ) : costEach !== null ? (
        <View className="flex-row items-center justify-between">
          <Text variant="muted">Your share if you accept</Text>
          <Text variant="body">${costEach}</Text>
        </View>
      ) : (
        <Text variant="muted">Cost locks in once a driver volunteers.</Text>
      )}
      <View className="flex-row gap-2 pt-1">
        <View className="flex-1">
          <Button
            label={
              isDriveRequest
                ? (estCollection !== null ? `Accept · ~$${estCollection}` : 'Accept & drive')
                : costEach !== null ? `Accept · $${costEach}` : 'Accept'
            }
            onPress={handleAccept}
            loading={accept.isPending}
          />
        </View>
        <View className="flex-1">
          <Button label="Decline" variant="secondary" onPress={handleDecline} loading={decline.isPending} />
        </View>
      </View>
    </Card>
  );
}

type RidesFilter = 'all' | 'open' | 'confirmed';

const ACCENT = '#60B0F0';
const COLLECT_COLOR = '#9B9E39'; // olive — money coming in
const OWE_COLOR = '#EF0802'; // red — money going out

function ActionTile({
  icon,
  label,
  hint,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  hint?: string;
  onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress} className="flex-1 active:opacity-70">
      <View
        style={{ borderColor: '#d9d6d0' }}
        className="h-20 rounded-2xl border items-center justify-center gap-0.5"
      >
        <Ionicons name={icon} size={22} color={ACCENT} />
        <Text style={{ color: ACCENT }} className="text-sm font-semibold">
          {label}
        </Text>
        {hint ? (
          <Text variant="muted" className="text-[10px]">
            {hint}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}

function FilterChip({
  label,
  active,
  onPress,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress} hitSlop={6}>
      <Text
        variant={active ? 'body' : 'muted'}
        style={active ? { color: ACCENT } : undefined}
        className={active ? 'font-semibold' : ''}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export default function RidesScreen() {
  const { data: rides, isLoading } = useRides();
  const { data: myShares } = useMyParticipations();
  const { data: posts } = useRidePosts();
  const { data: myInterests } = useMyInterests();
  const { data: invitations } = useMyInvitations();
  const userId = useSession((s) => s.user?.id);
  const router = useRouter();

  const [filter, setFilter] = useState<RidesFilter>('all');

  // Classify ride_posts by my membership and whether the ride is "settled"
  // (driver-mode posts are always settled; driver-wanted posts settle once a
  // driver has accepted). A settled post I'm in = a confirmed ride for me,
  // even though the row lives in ride_posts rather than rides.
  const isMember = (p: RidePostWithCreator) =>
    p.creator_id === userId || myInterests?.[p.id]?.status === 'accepted';
  const isSettled = (p: RidePostWithCreator) =>
    p.kind === 'passengers_wanted' || p.has_driver;
  const amDriverOnPost = (p: RidePostWithCreator) =>
    (p.kind === 'passengers_wanted' && p.creator_id === userId) ||
    myInterests?.[p.id]?.role === 'driver';

  const allPosts = posts ?? [];
  // Posts I'm in but still waiting on something (typically no driver yet) —
  // these are "open" from the user's perspective: still being planned.
  const planningPosts = allPosts.filter((p) => isMember(p) && !isSettled(p));
  // Posts I'm not in yet — browsable feed of friends' open rides.
  const friendOpenPosts = allPosts.filter((p) => !isMember(p));
  // Posts I'm in that are settled — count as confirmed rides for display.
  const myConfirmedPosts = allPosts.filter((p) => isMember(p) && isSettled(p));
  const confirmedRides = rides ?? [];

  // Split confirmed items by role (driver vs passenger).
  const confirmedPostsAsDriver = myConfirmedPosts.filter((p) => amDriverOnPost(p));
  const confirmedPostsAsPassenger = myConfirmedPosts.filter((p) => !amDriverOnPost(p));
  const confirmedRidesAsDriver = confirmedRides.filter((r) => r.driver_id === userId);
  const confirmedRidesAsPassenger = confirmedRides.filter((r) => r.driver_id !== userId);
  const hasDriverRides = confirmedPostsAsDriver.length > 0 || confirmedRidesAsDriver.length > 0;
  const hasPassengerRides = confirmedPostsAsPassenger.length > 0 || confirmedRidesAsPassenger.length > 0;

  const showOpen = filter === 'all' || filter === 'open';
  const showConfirmed = filter === 'all' || filter === 'confirmed';

  const hasOpen = friendOpenPosts.length > 0 || planningPosts.length > 0;
  const hasConfirmed = hasDriverRides || hasPassengerRides;

  return (
    <Screen padded={false}>
      <View className="px-6 pt-4 pb-3">
        <Text variant="display">Rides</Text>
      </View>

      <View className="px-6 flex-row gap-2 pb-3">
        <ActionTile
          icon="receipt-outline"
          label="Split"
          hint="With friends"
          onPress={() => router.push('/ride/new')}
        />
        <ActionTile
          icon="megaphone-outline"
          label="Post"
          hint="Open ride"
          onPress={() => router.push('/ride-post/new')}
        />
        <ActionTile
          icon="enter-outline"
          label="Join"
          hint="Enter code"
          onPress={() => router.push('/ride/join')}
        />
      </View>

      <View className="px-6 pb-3 flex-row gap-6">
        <FilterChip label="All" active={filter === 'all'} onPress={() => setFilter('all')} />
        <FilterChip label="Open" active={filter === 'open'} onPress={() => setFilter('open')} />
        <FilterChip label="Confirmed" active={filter === 'confirmed'} onPress={() => setFilter('confirmed')} />
      </View>

      <Divider />

      <ScrollView contentContainerStyle={{ paddingBottom: 24 }}>
        {showOpen && invitations && invitations.length > 0 ? (
          <>
            <View className="px-6 pt-4 pb-1">
              <Text variant="label">Ride invitations</Text>
            </View>
            <View className="px-6 py-3 gap-2">
              {invitations.map((inv) => (
                <InvitationCard key={inv.post.id} invitation={inv} />
              ))}
            </View>
            <Divider />
          </>
        ) : null}

        {showOpen && planningPosts.length > 0 ? (
          <>
            <View className="px-6 pt-4 pb-1">
              <Text variant="label">Rides you're planning</Text>
            </View>
            <View className="px-6 py-3 gap-2">
              {planningPosts.map((p) => (
                <OpenPostCard
                  key={p.id}
                  post={p}
                  amCreator={p.creator_id === userId}
                  amJoined={myInterests?.[p.id]?.status === 'accepted'}
                  myRole={myInterests?.[p.id]?.role}
                />
              ))}
            </View>
            <Divider />
          </>
        ) : null}

        {showOpen && friendOpenPosts.length > 0 ? (
          <>
            <View className="px-6 pt-4 pb-1">
              <Text variant="label">Open rides from friends</Text>
            </View>
            <View className="px-6 py-3 gap-2">
              {friendOpenPosts.map((p) => (
                <OpenPostCard
                  key={p.id}
                  post={p}
                  amCreator={false}
                  amJoined={myInterests?.[p.id]?.status === 'accepted'}
                  myRole={myInterests?.[p.id]?.role}
                />
              ))}
            </View>
            <Divider />
          </>
        ) : null}

        {showConfirmed && isLoading ? (
          <View className="px-6 py-4"><Text variant="muted">Loading…</Text></View>
        ) : null}

        {showConfirmed && hasDriverRides ? (
          <>
            <View className="px-6 pt-4 pb-1">
              <Text variant="label">Your rides as driver</Text>
            </View>
            <View className="px-6 py-3 gap-2">
              {confirmedPostsAsDriver.map((p) => (
                <OpenPostCard
                  key={p.id}
                  post={p}
                  amCreator={p.creator_id === userId}
                  amJoined={myInterests?.[p.id]?.status === 'accepted'}
                  myRole={myInterests?.[p.id]?.role}
                />
              ))}
              {confirmedRidesAsDriver.map((item) => (
                <ConfirmedRideRow
                  key={item.id}
                  item={item}
                  amDriver={true}
                  myShare={myShares?.[item.id]}
                />
              ))}
            </View>
            <Divider />
          </>
        ) : null}

        {showConfirmed && hasPassengerRides ? (
          <>
            <View className="px-6 pt-4 pb-1">
              <Text variant="label">Your rides as passenger</Text>
            </View>
            <View className="px-6 py-3 gap-2">
              {confirmedPostsAsPassenger.map((p) => (
                <OpenPostCard
                  key={p.id}
                  post={p}
                  amCreator={p.creator_id === userId}
                  amJoined={myInterests?.[p.id]?.status === 'accepted'}
                  myRole={myInterests?.[p.id]?.role}
                />
              ))}
              {confirmedRidesAsPassenger.map((item) => (
                <ConfirmedRideRow
                  key={item.id}
                  item={item}
                  amDriver={false}
                  myShare={myShares?.[item.id]}
                />
              ))}
            </View>
            <Divider />
          </>
        ) : null}

        {showConfirmed && !isLoading && !hasConfirmed ? (
          <View className="px-6 pt-4 pb-8">
            <Text variant="label">Your confirmed rides</Text>
            <Text variant="muted" className="mt-2">No confirmed rides yet.</Text>
          </View>
        ) : null}

        {filter === 'open' && !hasOpen ? (
          <View className="px-6 py-8">
            <Text variant="muted">No open rides right now. Post one or ask a friend to drive.</Text>
          </View>
        ) : null}
      </ScrollView>
    </Screen>
  );
}
