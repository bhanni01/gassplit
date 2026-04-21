import { View, type ViewProps } from 'react-native';

type Props = ViewProps & { className?: string };

export function Card({ className = '', ...rest }: Props) {
  return (
    <View
      {...rest}
      className={`rounded-2xl border border-line dark:border-[#262626] p-4 ${className}`}
    />
  );
}
