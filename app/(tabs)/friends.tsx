import { useState } from 'react';
import { FlatList, Share, View, Alert } from 'react-native';
import { Screen, Text, Input, Button, Card, Divider } from '@/components/ui';
import { useFriends, useAddFriendByCode } from '@/hooks/useFriends';
import { useProfile } from '@/hooks/useProfile';

export default function FriendsScreen() {
  const { data: friends, isLoading } = useFriends();
  const { data: profile } = useProfile();
  const addFriend = useAddFriendByCode();
  const [code, setCode] = useState('');

  async function handleAdd() {
    try {
      await addFriend.mutateAsync(code);
      setCode('');
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Failed to add friend';
      Alert.alert('Could not add friend', msg);
    }
  }

  async function handleShare() {
    if (!profile?.friend_code) return;
    await Share.share({
      message: `Add me on GasSplit — my code is ${profile.friend_code}`,
    });
  }

  return (
    <Screen padded={false}>
      <View className="px-6 pt-4 pb-3">
        <Text variant="display">Friends</Text>
      </View>

      <View className="px-6 pb-4 gap-3">
        <Card className="gap-3">
          <Text variant="label">Your code</Text>
          <Text variant="title">{profile?.friend_code ?? '—'}</Text>
          <Button label="Share my code" variant="secondary" onPress={handleShare} />
        </Card>

        <Card className="gap-3">
          <Text variant="label">Add friend by code</Text>
          <Input
            value={code}
            onChangeText={(t) => setCode(t.toUpperCase())}
            autoCapitalize="characters"
            maxLength={6}
            placeholder="ABC123"
          />
          <Button label="Add" onPress={handleAdd} loading={addFriend.isPending} />
        </Card>
      </View>

      <Divider />

      <View className="px-6 pt-4">
        <Text variant="label">Your friends</Text>
      </View>

      {isLoading ? (
        <View className="p-6"><Text variant="muted">Loading…</Text></View>
      ) : !friends || friends.length === 0 ? (
        <View className="p-6"><Text variant="muted">No friends added yet.</Text></View>
      ) : (
        <FlatList
          data={friends}
          keyExtractor={(f) => f.id}
          contentContainerStyle={{ padding: 24, gap: 8 }}
          renderItem={({ item }) => (
            <Card className="flex-row items-center justify-between">
              <Text variant="body">{item.display_name ?? 'Friend'}</Text>
              <Text variant="muted">{item.friend_code}</Text>
            </Card>
          )}
        />
      )}
    </Screen>
  );
}
