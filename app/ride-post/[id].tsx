import { Alert, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Screen, Text, Card, Divider, Header, Button } from '@/components/ui';
import {
  useRidePost,
  useRidePostInterests,
  useMyInterests,
  useToggleInterest,
  useCancelRidePost,
} from '@/hooks/useRidePosts';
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

const KIND_LABEL = {
  driver_wanted: 'Looking for a driver',
  passengers_wanted: 'Looking for passengers',
};

export default function RidePostDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: post, isLoading } = useRidePost(id);
  const { data: interests } = useRidePostInterests(id);
  const { data: myInterests } = useMyInterests();
  const toggle = useToggleInterest();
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
  const amInterested = myInterests?.has(post.id) ?? false;

  function handleToggle() {
    toggle.mutate({ postId: post!.id, on: !amInterested });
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
          <Text variant="label">{KIND_LABEL[post.kind]}</Text>
          <Text variant="display">{post.dest_label}</Text>
          <Text variant="muted">
            {formatDateTime(post.scheduled_for)} · posted by{' '}
            {amCreator ? 'you' : (post.creator.display_name ?? post.creator.friend_code)}
          </Text>
        </View>

        {post.notes ? (
          <Card>
            <Text variant="body">{post.notes}</Text>
          </Card>
        ) : null}

        <Divider />

        <View className="gap-3">
          <Text variant="label">Interested ({interests?.length ?? 0})</Text>
          {!interests || interests.length === 0 ? (
            <Text variant="muted">No one has expressed interest yet.</Text>
          ) : (
            interests.map((i) => (
              <Card key={i.user_id} className="flex-row items-center justify-between">
                <Text variant="body">{i.user.display_name ?? i.user.friend_code}</Text>
                <Text variant="muted">{i.user.friend_code}</Text>
              </Card>
            ))
          )}
        </View>

        {amCreator ? (
          <Button label="Cancel post" variant="ghost" onPress={handleCancel} />
        ) : (
          <Button
            label={amInterested ? "Remove my interest" : "I'm interested"}
            variant={amInterested ? 'secondary' : 'primary'}
            onPress={handleToggle}
            loading={toggle.isPending}
          />
        )}
      </View>
    </Screen>
  );
}
