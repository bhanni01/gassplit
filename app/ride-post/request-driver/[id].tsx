import { Alert, Pressable, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { Screen, Text, Card, Header } from '@/components/ui';
import {
  useRidePost,
  useRidePostInterests,
  useSendDriveRequest,
  useFriendsWithVehicles,
} from '@/hooks/useRidePosts';
import { useFriends } from '@/hooks/useFriends';

function errMsg(e: unknown): string {
  if (e instanceof Error) return e.message;
  if (e && typeof e === 'object' && 'message' in e) {
    const m = (e as { message: unknown }).message;
    if (typeof m === 'string' && m.length > 0) return m;
  }
  return 'Unknown error';
}

export default function RequestDriver() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: post } = useRidePost(id);
  const { data: interests } = useRidePostInterests(id);
  const { data: friends } = useFriends();
  const { data: driverFriends } = useFriendsWithVehicles();
  const send = useSendDriveRequest();

  const hasDriver = (interests ?? []).some((i) => i.role === 'driver' && i.status === 'accepted');

  // Map friend_id → { role, status } so the row can display status + disable send.
  const interestByUser: Record<string, { role: string; status: string }> = {};
  for (const i of interests ?? []) {
    interestByUser[i.user_id] = { role: i.role, status: i.status };
  }

  async function handleSend(friendId: string) {
    try {
      await send.mutateAsync({ postId: id, targetUserId: friendId });
    } catch (e: unknown) {
      Alert.alert('Could not send', errMsg(e));
    }
  }

  return (
    <Screen scroll header={<Header variant="close" />}>
      <View className="gap-6">
        <View className="gap-2">
          <Text variant="display">Request a driver</Text>
          <Text variant="muted">
            {post ? `${post.origin_label ? post.origin_label + ' → ' : ''}${post.dest_label}` : ''}
          </Text>
          <Text variant="muted">
            Friends with a saved car are tagged. Anyone can accept — they'll pick their vehicle when they do.
          </Text>
        </View>

        {hasDriver ? (
          <Card>
            <Text variant="muted">This ride already has a driver.</Text>
          </Card>
        ) : null}

        <View className="gap-2">
          {!friends || friends.length === 0 ? (
            <Text variant="muted">No friends to ask.</Text>
          ) : (
            friends.map((f) => {
              const state = interestByUser[f.id];
              const hasCar = driverFriends?.has(f.id) ?? false;
              const isRequested = state?.role === 'driver' && state?.status === 'pending';
              const isAccepted = state?.status === 'accepted';
              const disabled =
                hasDriver || send.isPending || isRequested || isAccepted;

              let rightLabel = 'Send';
              if (isAccepted && state?.role === 'driver') rightLabel = 'driver';
              else if (isAccepted) rightLabel = 'going';
              else if (isRequested) rightLabel = 'requested';

              return (
                <Pressable
                  key={f.id}
                  onPress={() => !disabled && handleSend(f.id)}
                  disabled={disabled}
                >
                  <Card className={`flex-row items-center justify-between ${disabled ? 'opacity-50' : ''}`}>
                    <View>
                      <Text variant="body">{f.display_name ?? f.friend_code}</Text>
                      <Text variant="muted">{hasCar ? 'Has a car' : 'No car saved'}</Text>
                    </View>
                    <Text variant="body">{rightLabel}</Text>
                  </Card>
                </Pressable>
              );
            })
          )}
        </View>
      </View>
    </Screen>
  );
}
