import { useEffect, useRef, useState } from 'react';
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
import { useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Text, Header } from '@/components/ui';
import { useRidePost } from '@/hooks/useRidePosts';
import { useRidePostMessages, useSendRidePostMessage, type RidePostMessageRow } from '@/hooks/useRidePostChat';
import { useSession } from '@/stores/session';

function formatTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  } catch {
    return '';
  }
}

function MessageRow({ m, mine }: { m: RidePostMessageRow; mine: boolean }) {
  const senderName = m.sender.display_name ?? m.sender.friend_code;
  return (
    <View className={`px-6 py-1 ${mine ? 'items-end' : 'items-start'}`}>
      {!mine ? <Text variant="label" className="mb-1">{senderName}</Text> : null}
      <View
        className={`max-w-[80%] rounded-2xl px-4 py-2 ${
          mine
            ? 'bg-ink dark:bg-paper'
            : 'bg-transparent border border-line dark:border-[#262626]'
        }`}
      >
        <Text className={mine ? 'text-paper dark:text-ink' : 'text-ink dark:text-paper'}>
          {m.content}
        </Text>
      </View>
      <Text variant="muted" className="text-xs mt-1">{formatTime(m.created_at)}</Text>
    </View>
  );
}

export default function RidePostChat() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: post } = useRidePost(id);
  const { data: messages } = useRidePostMessages(id);
  const send = useSendRidePostMessage();
  const userId = useSession((s) => s.user?.id);
  const scheme = useColorScheme();
  const tint = scheme === 'dark' ? '#fafafa' : '#0a0a0a';

  const [draft, setDraft] = useState('');
  const listRef = useRef<FlatList<RidePostMessageRow>>(null);

  useEffect(() => {
    if (messages && messages.length > 0) {
      setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 50);
    }
  }, [messages?.length]);

  async function handleSend() {
    const trimmed = draft.trim();
    if (!trimmed || send.isPending) return;
    setDraft('');
    try {
      await send.mutateAsync({ postId: id, content: trimmed });
    } catch {
      // silently swallow; a retry on next send attempt is fine
      setDraft(trimmed);
    }
  }

  return (
    <SafeAreaView className="flex-1 bg-paper dark:bg-ink" edges={['top', 'left', 'right', 'bottom']}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        className="flex-1"
        keyboardVerticalOffset={0}
      >
        <Header variant="back" />
        <View className="px-6 pb-3">
          <Text variant="label">Chat</Text>
          <Text variant="title">
            {post ? `${post.origin_label ? post.origin_label + ' → ' : ''}${post.dest_label}` : '…'}
          </Text>
        </View>

        <FlatList
          ref={listRef}
          data={messages ?? []}
          keyExtractor={(m) => m.id}
          contentContainerStyle={{ paddingVertical: 8 }}
          renderItem={({ item }) => <MessageRow m={item} mine={item.sender_id === userId} />}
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
            className={`h-10 w-10 rounded-full items-center justify-center bg-ink dark:bg-paper ${!draft.trim() || send.isPending ? 'opacity-40' : ''}`}
            accessibilityLabel="Send message"
            accessibilityRole="button"
          >
            <Ionicons name="arrow-up" size={20} color={scheme === 'dark' ? '#0a0a0a' : '#fafafa'} />
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
