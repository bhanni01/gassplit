import { ActivityIndicator, Pressable, type PressableProps } from 'react-native';
import { Text } from './text';

type Variant = 'primary' | 'secondary' | 'ghost';

type Props = Omit<PressableProps, 'children'> & {
  label: string;
  variant?: Variant;
  loading?: boolean;
};

const BASE =
  'h-14 rounded-2xl items-center justify-center px-5 active:opacity-70';

const VARIANT: Record<Variant, { container: string; label: string }> = {
  primary: {
    container: 'bg-ink dark:bg-paper',
    label: 'text-paper dark:text-ink font-semibold text-base',
  },
  secondary: {
    container: 'bg-transparent border border-line dark:border-[#262626]',
    label: 'text-ink dark:text-paper font-medium text-base',
  },
  ghost: {
    container: 'bg-transparent',
    label: 'text-ink dark:text-paper font-medium text-base',
  },
};

export function Button({ label, variant = 'primary', loading, disabled, ...rest }: Props) {
  const v = VARIANT[variant];
  return (
    <Pressable
      {...rest}
      disabled={disabled || loading}
      className={`${BASE} ${v.container} ${disabled ? 'opacity-40' : ''}`}
    >
      {loading ? (
        <ActivityIndicator color={variant === 'primary' ? '#fff' : '#0a0a0a'} />
      ) : (
        <Text className={v.label}>{label}</Text>
      )}
    </Pressable>
  );
}
