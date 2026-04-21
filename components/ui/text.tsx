import { Text as RNText, type TextProps } from 'react-native';

type Variant = 'display' | 'title' | 'body' | 'label' | 'muted';

const VARIANT: Record<Variant, string> = {
  display: 'text-4xl font-semibold tracking-tight text-ink dark:text-paper',
  title: 'text-2xl font-semibold tracking-tight text-ink dark:text-paper',
  body: 'text-base text-ink dark:text-paper',
  label: 'text-sm font-medium uppercase tracking-wider text-muted',
  muted: 'text-sm text-muted',
};

type Props = TextProps & { variant?: Variant; className?: string };

export function Text({ variant = 'body', className = '', ...rest }: Props) {
  return <RNText {...rest} className={`${VARIANT[variant]} ${className}`} />;
}
