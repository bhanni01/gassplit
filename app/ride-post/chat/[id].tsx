import { useEffect, useMemo, useRef, useState } from 'react';
import {
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  TextInput,
  View,
  useColorScheme,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Text, Header } from '@/components/ui';
import { useRidePost, useRidePostInterests } from '@/hooks/useRidePosts';
import {
  useRidePostMessages,
  useSendRidePostMessage,
  useMarkMessagesRead,
  type RidePostMessageRow,
} from '@/hooks/useRidePostChat';
import { useSession } from '@/stores/session';

const ACCENT = '#60B0F0';
const MINE_BUBBLE = '#9B9E39'; // olive — your voice
const THEIR_BUBBLE = '#3B5970'; // slate — their voice
const BANNER_BG = '#3B5970';
const COUNTDOWN_COLOR = '#E8F000'; // yellow — time-sensitive
const READ_COLOR = '#9B9E39'; // olive — positive ack
const MEMBERS_COLOR = '#703A38'; // brown — secondary nav

function formatTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  } catch {
    return '';
  }
}

function formatRideDateTime(iso: string): { date: string; time: string } {
  try {
    const d = new Date(iso);
    return {
      date: d.toLocaleDateString(undefined, {
        weekday: 'long',
        month: 'short',
        day: 'numeric',
      }),
      time: d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }),
    };
  } catch {
    return { date: '', time: '' };
  }
}

function relativeTime(iso: string): string {
  try {
    const target = new Date(iso).getTime();
    const now = Date.now();
    const diffMin = Math.round((target - now) / 60000);
    if (Math.abs(diffMin) < 1) return 'now';
    const absMin = Math.abs(diffMin);
    if (absMin < 60) return diffMin > 0 ? `in ${absMin} min` : `${absMin} min ago`;
    const hours = Math.round(absMin / 60);
    if (absMin < 60 * 24) return diffMin > 0 ? `in ${hours}h` : `${hours}h ago`;
    const days = Math.round(hours / 24);
    return diffMin > 0 ? `in ${days} day${days === 1 ? '' : 's'}` : `${days} day${days === 1 ? '' : 's'} ago`;
  } catch {
    return '';
  }
}

type MineBubbleProps = { m: RidePostMessageRow; showReceipt: boolean; readByOthers: boolean };

function MessageRow({
  m,
  mine,
  showReceipt,
  readByOthers,
}: {
  m: RidePostMessageRow;
  mine: boolean;
} & Partial<MineBubbleProps>) {
  const senderName = m.sender.display_name ?? m.sender.friend_code;
  return (
    <View className={`px-6 py-1 ${mine ? 'items-end' : 'items-start'}`}>
      {!mine ? <Text variant="label" className="mb-1">{senderName}</Text> : null}
      <View
        style={{
          maxWidth: '80%',
          backgroundColor: mine ? MINE_BUBBLE : THEIR_BUBBLE,
        }}
        className="rounded-2xl px-4 py-2"
      >
        <Text style={{ color: '#EEEBE6' }}>{m.content}</Text>
      </View>
      <View className="flex-row items-center gap-2 mt-1">
        <Text variant="muted" className="text-xs">{formatTime(m.created_at)}</Text>
        {mine && showReceipt ? (
          <Text
            className="text-xs"
            style={{ color: readByOthers ? READ_COLOR : undefined, fontWeight: readByOthers ? '700' : '400' }}
            variant={readByOthers ? undefined : 'muted'}
          >
            · {readByOthers ? 'Read' : 'Delivered'}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

export default function RidePostChat() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: post } = useRidePost(id);
  const { data: interests } = useRidePostInterests(id);
  const { data: messages } = useRidePostMessages(id);
  const send = useSendRidePostMessage();
  const markRead = useMarkMessagesRead();
  const userId = useSession((s) => s.user?.id);
  const scheme = useColorScheme();

  const [draft, setDraft] = useState('');
  const listRef = useRef<FlatList<RidePostMessageRow>>(null);

  // Index of the most recent message sent by me — only that one gets a receipt
  const lastMineIdx = useMemo(() => {
    if (!messages || !userId) return -1;
    for (let i = messages.length - 1; i >= 0; i--) {
      if (messages[i].sender_id === userId) return i;
    }
    return -1;
  }, [messages, userId]);

  // Member count excluding me — used to decide "Read" vs "Delivered"
  const otherMemberCount = useMemo(() => {
    if (!post || !interests) return 0;
    const ids = new Set<string>();
    if (post.kind === 'passengers_wanted') ids.add(post.creator_id);
    for (const i of interests) if (i.status === 'accepted') ids.add(i.user_id);
    if (userId) ids.delete(userId);
    return ids.size;
  }, [post, interests, userId]);

  useEffect(() => {
    if (messages && messages.length > 0) {
      setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 50);
    }
  }, [messages?.length]);

  // Mark any unread messages from others as read whenever the list updates
  useEffect(() => {
    if (!messages || !userId || !id) return;
    const hasUnreadFromOthers = messages.some(
      (m) => m.sender_id !== userId && !(m.read_by ?? []).includes(userId),
    );
    if (hasUnreadFromOthers) {
      markRead.mutate(id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [messages, userId, id]);

  async function handleSend() {
    const trimmed = draft.trim();
    if (!trimmed || send.isPending) return;
    setDraft('');
    try {
      await send.mutateAsync({ postId: id, content: trimmed });
    } catch {
      setDraft(trimmed);
    }
  }

  const ride = post ? formatRideDateTime(post.scheduled_for) : null;
  const relWhen = post ? relativeTime(post.scheduled_for) : '';

  return (
    <SafeAreaView className="flex-1 bg-paper dark:bg-ink" edges={['top', 'left', 'right', 'bottom']}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        className="flex-1"
        keyboardVerticalOffset={0}
      >
        {/* Header row */}
        <View className="flex-row items-center justify-between">
          <Header variant="back" />
          <Pressable
            onPress={() => router.push({ pathname: '/ride-post/members/[id]', params: { id } })}
            hitSlop={8}
            className="pr-4 h-12 flex-row items-center gap-1 active:opacity-70"
            accessibilityLabel="See members"
          >
            <Ionicons name="people-outline" size={22} color={MEMBERS_COLOR} />
            <Text style={{ color: MEMBERS_COLOR }} className="font-semibold">
              Members
            </Text>
          </Pressable>
        </View>

        {/* Ride info banner */}
        {post ? (
          <View className="px-6 pb-3">
            <View
              style={{ backgroundColor: BANNER_BG }}
              className="rounded-2xl p-4 gap-1"
            >
              <Text style={{ color: '#EEEBE6', opacity: 0.75, fontSize: 11, fontWeight: '700', letterSpacing: 1 }}>
                DEPARTURE
              </Text>
              <Text style={{ color: '#EEEBE6', fontSize: 22, fontWeight: '700' }}>
                {ride?.date} · {ride?.time}
              </Text>
              <View className="flex-row items-center justify-between">
                <Text style={{ color: '#EEEBE6', opacity: 0.85 }}>
                  {post.origin_label ? `${post.origin_label} → ` : ''}{post.dest_label}
                </Text>
                {relWhen ? (
                  <Text style={{ color: COUNTDOWN_COLOR, fontSize: 12, fontWeight: '700' }}>
                    {relWhen}
                  </Text>
                ) : null}
              </View>
            </View>
          </View>
        ) : null}

        <FlatList
          ref={listRef}
          data={messages ?? []}
          keyExtractor={(m) => m.id}
          contentContainerStyle={{ paddingVertical: 8 }}
          renderItem={({ item, index }) => {
            const mine = item.sender_id === userId;
            const showReceipt = mine && index === lastMineIdx;
            const readers = (item.read_by ?? []).filter((id) => id !== userId);
            const readByOthers = otherMemberCount > 0 && readers.length > 0;
            return (
              <MessageRow m={item} mine={mine} showReceipt={showReceipt} readByOthers={readByOthers} />
            );
          }}
          ItemSeparatorComponent={() => <View className="h-1" />}
          ListEmptyComponent={
            <View className="px-6 py-8">
              <Text variant="muted">No messages yet. Say hi.</Text>
            </View>
          }
          onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: false })}
        />

        <View className="border-t border-line dark:border-[#262626] px-4 py-2 flex-row items-end gap-2">
          <TextInput
            value={draft}
            onChangeText={setDraft}
            placeholder="Message"
            placeholderTextColor="#a3a3a3"
            multiline
            className="flex-1 min-h-[40px] max-h-32 px-3 py-2 rounded-2xl border border-line dark:border-[#262626] text-base text-ink dark:text-paper"
          />
          <Pressable
            onPress={handleSend}
            disabled={!draft.trim() || send.isPending}
            style={{ backgroundColor: ACCENT }}
            className={`h-10 w-10 rounded-full items-center justify-center ${!draft.trim() || send.isPending ? 'opacity-40' : ''}`}
            accessibilityLabel="Send message"
            accessibilityRole="button"
          >
            <Ionicons name="arrow-up" size={20} color="#0a0a0a" />
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
