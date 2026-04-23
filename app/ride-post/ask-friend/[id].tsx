import { useState } from 'react';
import { Alert, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Screen, Text, Input, Button, Card, Header, DateTimeField } from '@/components/ui';
import { useFriends } from '@/hooks/useFriends';
import { useCreateDriverWantedPost, useSendDriveRequest } from '@/hooks/useRidePosts';

function errMsg(e: unknown): string {
  if (e instanceof Error) return e.message;
  if (e && typeof e === 'object' && 'message' in e) {
    const m = (e as { message: unknown }).message;
    if (typeof m === 'string' && m.length > 0) return m;
  }
  return 'Unknown error';
}

export default function AskFriendToDrive() {
  const { id: friendId } = useLocalSearchParams<{ id: string }>();
  const { data: friends } = useFriends();
  const createPost = useCreateDriverWantedPost();
  const sendDriveRequest = useSendDriveRequest();

  const friend = friends?.find((f) => f.id === friendId);
  const name = friend?.display_name ?? friend?.friend_code ?? 'friend';

  const [originLabel, setOriginLabel] = useState('');
  const [destLabel, setDestLabel] = useState('');
  const [scheduledFor, setScheduledFor] = useState<Date>(new Date());
  const [notes, setNotes] = useState('');
  const [distance, setDistance] = useState('');
  const [price, setPrice] = useState('');
  const [tolls, setTolls] = useState('');
  const [extras, setExtras] = useState('');

  const submitting = createPost.isPending || sendDriveRequest.isPending;
  const canSubmit = destLabel.trim().length > 0 && !submitting;

  async function handleSubmit() {
    if (!canSubmit) {
      Alert.alert('Destination required');
      return;
    }
    try {
      const postId = await createPost.mutateAsync({
        origin_label: originLabel.trim() || undefined,
        dest_label: destLabel.trim(),
        scheduled_for: scheduledFor.toISOString(),
        notes: notes.trim() || undefined,
        invited_user_ids: [],
        distance_mi: Number(distance) > 0 ? Number(distance) : undefined,
        price_per_gal: price ? Number(price) : undefined,
        tolls_amount: Number(tolls) || 0,
        extras_amount: Number(extras) || 0,
      });
      await sendDriveRequest.mutateAsync({ postId, targetUserId: friendId });
      router.replace({ pathname: '/ride-post/[id]', params: { id: postId } });
    } catch (e: unknown) {
      Alert.alert('Could not send request', errMsg(e));
    }
  }

  return (
    <Screen scroll header={<Header variant="close" />}>
      <View className="gap-6">
        <View className="gap-2">
          <Text variant="display">Ask {name} to drive</Text>
          <Text variant="muted">
            Creates an open ride and sends them a drive request. They'll pick their vehicle when they accept.
          </Text>
        </View>

        <Card className="gap-4">
          <Input label="From" value={originLabel} onChangeText={setOriginLabel} placeholder="Seattle, WA" />
          <Input label="To" value={destLabel} onChangeText={setDestLabel} placeholder="Portland, OR" />
          <DateTimeField label="When" value={scheduledFor} onChange={setScheduledFor} />
          <Input label="Distance (mi, optional)" value={distance} onChangeText={setDistance} keyboardType="decimal-pad" placeholder="340" />
          <Input label="Gas price ($/gal, optional)" value={price} onChangeText={setPrice} keyboardType="decimal-pad" placeholder="4.50" />
          <Input label="Tolls (optional)" value={tolls} onChangeText={setTolls} keyboardType="decimal-pad" placeholder="0" />
          <Input label="Extras (optional)" value={extras} onChangeText={setExtras} keyboardType="decimal-pad" placeholder="0" />
          <Input label="Notes (optional)" value={notes} onChangeText={setNotes} placeholder="Flexible on time" multiline />
        </Card>

        <Button label="Send drive request" onPress={handleSubmit} loading={submitting} disabled={!canSubmit} />
      </View>
    </Screen>
  );
}
