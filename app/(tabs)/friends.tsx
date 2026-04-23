import { useState } from 'react';
import { Alert, Pressable, ScrollView, Share, View, useColorScheme } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Screen, Text, Input, Button, Card, Divider, Badge, Avatar } from '@/components/ui';
import {
  useFriends,
  useFriendRequests,
  useSendFriendRequest,
  useAcceptFriendRequest,
  useRejectFriendRequest,
} from '@/hooks/useFriends';
import { useFriendsWithVehicles } from '@/hooks/useRidePosts';
import { useProfile } from '@/hooks/useProfile';
import { useSession } from '@/stores/session';

export default function FriendsScreen() {
  const userId = useSession((s) => s.user?.id);
  const { data: profile } = useProfile();
  const { data: friends } = useFriends();
  const { data: requests } = useFriendRequests();
  const { data: driverFriends } = useFriendsWithVehicles();
  const send = useSendFriendRequest();
  const accept = useAcceptFriendRequest();
  const reject = useRejectFriendRequest();
  const router = useRouter();
  const scheme = useColorScheme();
  const [code, setCode] = useState('');
  const iconColor = scheme === 'dark' ? '#fafafa' : '#0a0a0a';

  const incoming = (requests ?? []).filter((r) => r.to_user_id === userId);
  const outgoing = (requests ?? []).filter((r) => r.from_user_id === userId);

  async function handleSend() {
    try {
      const result = await send.mutateAsync(code);
      setCode('');
      if (result === null) {
        Alert.alert('Friend added', 'They had already requested you — now you are friends.');
      } else {
        Alert.alert('Request sent', 'They will see it next time they open GasSplit.');
      }
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Failed to send request';
      Alert.alert('Could not send request', msg);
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

      <ScrollView contentContainerStyle={{ paddingBottom: 24 }}>
        <View className="px-6 pb-4 gap-3">
          <Card className="gap-3">
            <View className="flex-row items-center gap-3">
              <Avatar
                url={profile?.avatar_url}
                name={profile?.display_name}
                seed={profile?.id}
                size={56}
              />
              <View className="flex-1">
                <Text variant="label">Your code</Text>
                <Text variant="title">{profile?.friend_code ?? '—'}</Text>
              </View>
              <Pressable
                onPress={() => router.push('/qr/share')}
                hitSlop={8}
                accessibilityLabel="Show my QR"
                style={{
                  borderColor: '#d9d6d0',
                  borderWidth: 1,
                  height: 44,
                  width: 44,
                  borderRadius: 22,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Ionicons name="qr-code-outline" size={22} color={iconColor} />
              </Pressable>
            </View>
            <Button label="Share my code" variant="secondary" onPress={handleShare} />
          </Card>

          <Card className="gap-3">
            <Text variant="label">Add a friend</Text>
            <Input
              value={code}
              onChangeText={setCode}
              autoCapitalize="none"
              autoCorrect={false}
              maxLength={20}
              placeholder="username"
            />
            <Button label="Send request" onPress={handleSend} loading={send.isPending} />

            <View className="flex-row items-center gap-2 pt-1">
              <View style={{ flex: 1, height: 1, backgroundColor: '#d9d6d0' }} />
              <Text variant="muted" className="text-xs">or</Text>
              <View style={{ flex: 1, height: 1, backgroundColor: '#d9d6d0' }} />
            </View>

            <Pressable
              onPress={() => router.push('/qr/scan')}
              className="h-14 rounded-2xl border border-line dark:border-[#262626] flex-row items-center justify-center gap-2 active:opacity-70"
            >
              <Ionicons name="scan-outline" size={20} color={iconColor} />
              <Text variant="body" className="font-medium">Scan QR code</Text>
            </Pressable>
          </Card>
        </View>

        {incoming.length > 0 ? (
          <>
            <Divider />
            <View className="px-6 pt-4">
              <Text variant="label">Incoming requests</Text>
            </View>
            <View className="px-6 py-3 gap-2">
              {incoming.map((req) => (
                <Card key={req.id} className="gap-3">
                  <View className="flex-row items-center gap-3">
                    <Avatar url={req.from.avatar_url} name={req.from.display_name} seed={req.from.id} size={44} />
                    <View className="flex-1">
                      <Text variant="body">{req.from.display_name ?? 'Friend'}</Text>
                      <Text variant="muted">{req.from.friend_code}</Text>
                    </View>
                    <Badge variant="pending" />
                  </View>
                  <View className="flex-row gap-2">
                    <View className="flex-1">
                      <Button label="Accept" onPress={() => accept.mutate(req.id)} />
                    </View>
                    <View className="flex-1">
                      <Button label="Reject" variant="secondary" onPress={() => reject.mutate(req.id)} />
                    </View>
                  </View>
                </Card>
              ))}
            </View>
          </>
        ) : null}

        {outgoing.length > 0 ? (
          <>
            <Divider />
            <View className="px-6 pt-4">
              <Text variant="label">Pending (sent)</Text>
            </View>
            <View className="px-6 py-3 gap-2">
              {outgoing.map((req) => (
                <Card key={req.id} className="flex-row items-center gap-3">
                  <Avatar url={req.to.avatar_url} name={req.to.display_name} seed={req.to.id} size={44} />
                  <View className="flex-1">
                    <Text variant="body">{req.to.display_name ?? 'Friend'}</Text>
                    <Text variant="muted">{req.to.friend_code}</Text>
                  </View>
                  <Badge variant="pending" />
                </Card>
              ))}
            </View>
          </>
        ) : null}

        {(() => {
          const list = friends ?? [];
          const drivers = list.filter((f) => driverFriends?.has(f.id));
          const passengers = list.filter((f) => !driverFriends?.has(f.id));

          if (list.length === 0) {
            return (
              <>
                <Divider />
                <View className="px-6 pt-4">
                  <Text variant="label">Your friends</Text>
                </View>
                <View className="px-6 py-4">
                  <Text variant="muted">No friends yet.</Text>
                </View>
              </>
            );
          }

          return (
            <>
              {drivers.length > 0 ? (
                <>
                  <Divider />
                  <View className="px-6 pt-4 flex-row items-center gap-2">
                    <Text variant="label">Drivers ({drivers.length})</Text>
                  </View>
                  <View className="px-6 py-3 gap-2">
                    {drivers.map((f) => (
                      <Pressable
                        key={f.id}
                        onPress={() =>
                          router.push({ pathname: '/ride-post/ask-friend/[id]', params: { id: f.id } })
                        }
                      >
                        <Card className="flex-row items-center gap-3">
                          <Avatar url={f.avatar_url} name={f.display_name} seed={f.id} size={44} />
                          <View className="flex-1">
                            <Text variant="body">{f.display_name ?? 'Friend'}</Text>
                            <Text variant="muted">{f.friend_code}</Text>
                          </View>
                          <View className="items-end gap-1">
                            <Badge variant="driver" />
                            <Text variant="muted" className="text-xs">Tap to ask</Text>
                          </View>
                        </Card>
                      </Pressable>
                    ))}
                  </View>
                </>
              ) : null}

              {passengers.length > 0 ? (
                <>
                  <Divider />
                  <View className="px-6 pt-4">
                    <Text variant="label">Passengers ({passengers.length})</Text>
                  </View>
                  <View className="px-6 py-3 gap-2">
                    {passengers.map((f) => (
                      <Card key={f.id} className="flex-row items-center gap-3">
                        <Avatar url={f.avatar_url} name={f.display_name} seed={f.id} size={44} />
                        <View className="flex-1">
                          <Text variant="body">{f.display_name ?? 'Friend'}</Text>
                          <Text variant="muted">{f.friend_code}</Text>
                        </View>
                        <Badge variant="passenger" />
                      </Card>
                    ))}
                  </View>
                </>
              ) : null}
            </>
          );
        })()}
      </ScrollView>
    </Screen>
  );
}
