import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Avatar, Text } from '@/components/ui';

const ACCENT = '#60B0F0';
const COLS = 4;
const VISIBLE_ROWS = 2;
const COLLAPSED_SLOTS = VISIBLE_ROWS * COLS; // 8

type PickerFriend = {
  id: string;
  display_name: string | null;
  friend_code: string;
  avatar_url: string | null;
};

export function FriendPickerGrid({
  friends,
  selected,
  onToggle,
}: {
  friends: PickerFriend[];
  selected: Set<string>;
  onToggle: (id: string) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const overflow = Math.max(0, friends.length - (COLLAPSED_SLOTS - 1));
  const showPlusTile = !expanded && friends.length > COLLAPSED_SLOTS;
  const visible = !expanded && showPlusTile
    ? friends.slice(0, COLLAPSED_SLOTS - 1)
    : friends;

  return (
    <View className="flex-row flex-wrap" style={{ rowGap: 12 }}>
      {visible.map((f) => {
        const on = selected.has(f.id);
        const name = f.display_name ?? `@${f.friend_code}`;
        return (
          <Pressable
            key={f.id}
            onPress={() => onToggle(f.id)}
            style={{ width: `${100 / COLS}%` }}
            className="items-center active:opacity-70"
          >
            <View
              style={{
                padding: 2,
                borderRadius: 100,
                borderWidth: 2,
                borderColor: on ? ACCENT : 'transparent',
              }}
            >
              <Avatar url={f.avatar_url} name={f.display_name} seed={f.id} size={52} />
            </View>
            <Text
              className="text-xs mt-1 text-center"
              numberOfLines={1}
              style={on ? { color: ACCENT, fontWeight: '600' } : undefined}
              variant={on ? undefined : 'muted'}
            >
              {name}
            </Text>
          </Pressable>
        );
      })}
      {showPlusTile ? (
        <Pressable
          onPress={() => setExpanded(true)}
          style={{ width: `${100 / COLS}%` }}
          className="items-center active:opacity-70"
        >
          <View
            style={{
              width: 56,
              height: 56,
              borderRadius: 28,
              borderWidth: 2,
              borderColor: ACCENT,
              borderStyle: 'dashed',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Ionicons name="add" size={24} color={ACCENT} />
          </View>
          <Text
            className="text-xs mt-1 text-center"
            style={{ color: ACCENT, fontWeight: '600' }}
          >
            +{overflow} more
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}
