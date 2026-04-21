import { Pressable, View, useColorScheme } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Text } from './text';

type Props = {
  variant?: 'back' | 'close';
  title?: string;
  onBack?: () => void;
};

export function Header({ variant = 'back', title, onBack }: Props) {
  const router = useRouter();
  const scheme = useColorScheme();
  const tint = scheme === 'dark' ? '#fafafa' : '#0a0a0a';

  const handlePress = onBack ?? (() => router.back());
  const iconName = variant === 'back' ? 'chevron-back' : 'close';
  const iconSize = variant === 'back' ? 26 : 24;

  return (
    <View className="h-12 flex-row items-center px-2">
      <Pressable
        onPress={handlePress}
        hitSlop={8}
        className="h-10 w-10 items-center justify-center active:opacity-60"
        accessibilityLabel={variant === 'back' ? 'Go back' : 'Close'}
        accessibilityRole="button"
      >
        <Ionicons name={iconName} size={iconSize} color={tint} />
      </Pressable>
      {title ? (
        <Text variant="label" className="ml-1">
          {title}
        </Text>
      ) : null}
    </View>
  );
}
