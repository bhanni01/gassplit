import { View, Text as RNText } from 'react-native';

export type BadgeVariant =
  | 'pending'
  | 'planning'
  | 'open'
  | 'driving'
  | 'riding'
  | 'driver'
  | 'passenger';

const BADGE: Record<BadgeVariant, { bg: string; fg: string; label: string }> = {
  pending: { bg: '#EF0802', fg: '#ffffff', label: 'PENDING' },
  planning: { bg: '#E8F000', fg: '#0a0a0a', label: 'PLANNING' },
  open: { bg: '#3B5970', fg: '#ffffff', label: 'OPEN' },
  driving: { bg: '#60B0F0', fg: '#0a0a0a', label: 'DRIVING' },
  riding: { bg: '#9B9E39', fg: '#ffffff', label: 'RIDING' },
  driver: { bg: '#60B0F0', fg: '#0a0a0a', label: 'DRIVER' },
  passenger: { bg: '#9B9E39', fg: '#ffffff', label: 'PASSENGER' },
};

export function Badge({ variant }: { variant: BadgeVariant }) {
  const s = BADGE[variant];
  return (
    <View
      style={{ backgroundColor: s.bg }}
      className="self-start rounded-full px-2 py-0.5"
    >
      <RNText
        style={{ color: s.fg, fontSize: 10, fontWeight: '700', letterSpacing: 1 }}
      >
        {s.label}
      </RNText>
    </View>
  );
}
