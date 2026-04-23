import { View, Text as RNText, useColorScheme } from 'react-native';
import { Avatar } from './avatar';

type Item = {
  id: string;
  name?: string | null;
  avatarUrl?: string | null;
};

type Props = {
  items: Item[];
  max?: number;
  size?: number;
};

export function AvatarStack({ items, max = 3, size = 28 }: Props) {
  const scheme = useColorScheme();
  const ringColor = scheme === 'dark' ? '#0a0a0a' : '#EEEBE6';

  const visible = items.slice(0, max);
  const overflow = Math.max(0, items.length - max);

  if (items.length === 0) return null;

  return (
    <View className="flex-row">
      {visible.map((it, i) => (
        <View
          key={it.id}
          style={{
            marginLeft: i === 0 ? 0 : -8,
            padding: 2,
            backgroundColor: ringColor,
            borderRadius: size + 4,
          }}
        >
          <Avatar url={it.avatarUrl} name={it.name} seed={it.id} size={size} />
        </View>
      ))}
      {overflow > 0 ? (
        <View
          style={{
            marginLeft: -8,
            padding: 2,
            backgroundColor: ringColor,
            borderRadius: size + 4,
          }}
        >
          <View
            style={{
              width: size,
              height: size,
              borderRadius: size / 2,
              backgroundColor: '#703A38',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <RNText
              style={{
                color: '#ffffff',
                fontSize: Math.max(10, size * 0.38),
                fontWeight: '700',
              }}
            >
              +{overflow}
            </RNText>
          </View>
        </View>
      ) : null}
    </View>
  );
}
