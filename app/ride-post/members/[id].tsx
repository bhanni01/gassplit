import { Alert, Pressable, ScrollView, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Screen, Text, Card, Header, Button, Badge, Avatar } from '@/components/ui';
import { useRidePost, useRidePostInterests } from '@/hooks/useRidePosts';
import { useFriends, useSendFriendRequest } from '@/hooks/useFriends';
import { useSession } from '@/stores/session';

const ACCENT = '#60B0F0';

function errMsg(e: unknown): string {
  if (e instanceof Error) return e.message;
  if (e && typeof e === 'object' && 'message' in e) {
    const m = (e as { message: unknown }).message;
    if (typeof m === 'string' && m.length > 0) return m;
  }
  return 'Unknown error';
}

type MemberRow = {
  userId: string;
  displayName: string | null;
  friendCode: string;
  avatarUrl: string | null;
  role: 'driver' | 'passenger';
  isCreator: boolean;
};

export default function RidePostMembers() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: post } = useRidePost(id);
  const { data: interests } = useRidePostInterests(id);
  const { data: friends } = useFriends();
  const sendFriend = useSendFriendRequest();
  const me = useSession((s) => s.user?.id);

  const friendIds = new Set((friends ?? []).map((f) => f.id));
  const accepted = (interests ?? []).filter((i) => i.status === 'accepted');

  const members: MemberRow[] = [];

  // For passengers_wanted posts the creator isn't in interests (they're the
  // driver). Add them explicitly at the top.
  if (post && post.kind === 'passengers_wanted') {
    members.push({
      userId: post.creator_id,
      displayName: post.creator.display_name,
      friendCode: post.creator.friend_code,
      avatarUrl: post.creator.avatar_url ?? null,
      role: 'driver',
      isCreator: true,
    });
  }

  for (const i of accepted) {
    members.push({
      userId: i.user_id,
      displayName: i.user.display_name,
      friendCode: i.user.friend_code,
      avatarUrl: i.user.avatar_url ?? null,
      role: i.role,
      isCreator: post?.creator_id === i.user_id,
    });
  }

  // Drivers first
  members.sort((a, b) => (a.role === 'driver' ? -1 : b.role === 'driver' ? 1 : 0));

  async function handleAddFriend(code: string) {
    try {
      await sendFriend.mutateAsync(code);
      Alert.alert('Request sent', 'They will see your request next time they open GasSplit.');
    } catch (e) {
      Alert.alert('Could not send', errMsg(e));
    }
  }

  return (
    <Screen scroll header={<Header variant="close" />}>
      <View className="gap-4">
        <View className="gap-2">
          <Text variant="display">Members</Text>
          <Text variant="muted">
            {post ? `${post.origin_label ? post.origin_label + ' → ' : ''}${post.dest_label}` : ''}
          </Text>
        </View>

        <View className="gap-2">
          {members.map((m) => {
            const isMe = m.userId === me;
            const isFriend = friendIds.has(m.userId);
            const canAdd = !isMe && !isFriend;
            return (
              <Card key={m.userId} className="gap-3">
                <View className="flex-row items-center gap-3">
                  <Avatar url={m.avatarUrl} name={m.displayName} seed={m.userId} size={44} />
                  <View className="flex-1">
                    <Text variant="body">
                      {m.displayName ?? 'Friend'}
                      {isMe ? ' (you)' : ''}
                      {m.isCreator ? ' · organizer' : ''}
                    </Text>
                    <Text variant="muted">@{m.friendCode}</Text>
                  </View>
                  <Badge variant={m.role} />
                </View>
                {canAdd ? (
                  <Pressable
                    onPress={() => handleAddFriend(m.friendCode)}
                    disabled={sendFriend.isPending}
                    className="h-10 rounded-2xl border border-line dark:border-[#262626] flex-row items-center justify-center gap-2 active:opacity-70"
                  >
                    <Ionicons name="person-add-outline" size={16} color={ACCENT} />
                    <Text style={{ color: ACCENT }} className="font-semibold">
                      Add as friend
                    </Text>
                  </Pressable>
                ) : null}
              </Card>
            );
          })}
        </View>
      </View>
    </Screen>
  );
}
