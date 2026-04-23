import { Image } from 'expo-image';
import { Text, View } from 'react-native';

// Deterministic color picker so each user keeps the same avatar background
// across renders, even without a photo.
const COLORS = ['#EF0802', '#60B0F0', '#9B9E39', '#3B5970', '#703A38'];

function hashToColor(id: string | null | undefined): string {
  if (!id) return COLORS[0];
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) | 0;
  return COLORS[Math.abs(h) % COLORS.length];
}

function initials(name: string | null | undefined): string {
  if (!name) return '?';
  return (
    name
      .split(/\s+/)
      .map((w) => w[0])
      .filter(Boolean)
      .slice(0, 2)
      .join('')
      .toUpperCase() || '?'
  );
}

type Props = {
  url?: string | null;
  name?: string | null;
  seed?: string | null;
  size?: number;
};

export function Avatar({ url, name, seed, size = 40 }: Props) {
  const bg = hashToColor(seed ?? name);
  const fontSize = Math.max(11, size * 0.38);
  const borderRadius = size / 2;

  if (url) {
    return (
      <Image
        source={{ uri: url }}
        style={{ width: size, height: size, borderRadius }}
        contentFit="cover"
        transition={200}
      />
    );
  }

  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius,
        backgroundColor: bg,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text style={{ color: '#ffffff', fontSize, fontWeight: '700' }}>
        {initials(name)}
      </Text>
    </View>
  );
}
