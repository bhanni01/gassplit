import { useState } from 'react';
import { Alert, View } from 'react-native';
import { router } from 'expo-router';
import { Screen, Text, Input, Button, Card, Header, DateTimeField } from '@/components/ui';
import { useCreateRidePost } from '@/hooks/useRidePosts';
import type { RidePostKind } from '@/types/db';

export default function NewRidePost() {
  const [kind, setKind] = useState<RidePostKind>('passengers_wanted');
  const [destLabel, setDestLabel] = useState('');
  const [notes, setNotes] = useState('');
  const [scheduledFor, setScheduledFor] = useState<Date>(new Date());
  const create = useCreateRidePost();

  async function handleSubmit() {
    if (!destLabel.trim()) {
      Alert.alert('Missing destination');
      return;
    }
    try {
      await create.mutateAsync({
        kind,
        dest_label: destLabel.trim(),
        scheduled_for: scheduledFor.toISOString(),
        notes: notes.trim() || undefined,
      });
      router.back();
    } catch (e: unknown) {
      Alert.alert('Could not post', e instanceof Error ? e.message : 'Unknown error');
    }
  }

  return (
    <Screen scroll header={<Header variant="close" />}>
      <View className="gap-6">
        <View className="gap-2">
          <Text variant="display">Post open ride</Text>
          <Text variant="muted">Let your friends know you're looking.</Text>
        </View>

        <View className="gap-3">
          <Text variant="label">I'm looking for</Text>
          <View className="flex-row gap-2">
            <View className="flex-1">
              <Button
                label="Driver"
                variant={kind === 'driver_wanted' ? 'primary' : 'secondary'}
                onPress={() => setKind('driver_wanted')}
              />
            </View>
            <View className="flex-1">
              <Button
                label="Passengers"
                variant={kind === 'passengers_wanted' ? 'primary' : 'secondary'}
                onPress={() => setKind('passengers_wanted')}
              />
            </View>
          </View>
        </View>

        <Card className="gap-4">
          <Input label="Destination" value={destLabel} onChangeText={setDestLabel} placeholder="Portland, OR" />
          <DateTimeField label="When" value={scheduledFor} onChange={setScheduledFor} />
          <Input
            label="Notes (optional)"
            value={notes}
            onChangeText={setNotes}
            placeholder={kind === 'passengers_wanted' ? 'I have 3 seats' : "Leaving early, need to be back by 6pm"}
            multiline
          />
        </Card>

        <Button label="Post" onPress={handleSubmit} loading={create.isPending} />
      </View>
    </Screen>
  );
}
