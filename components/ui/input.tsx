import { TextInput, type TextInputProps, View } from 'react-native';
import { Text } from './text';
import { forwardRef } from 'react';

type Props = TextInputProps & {
  label?: string;
  error?: string;
};

export const Input = forwardRef<TextInput, Props>(function Input(
  { label, error, className = '', ...rest },
  ref,
) {
  return (
    <View className="gap-2">
      {label ? <Text variant="label">{label}</Text> : null}
      <TextInput
        ref={ref}
        placeholderTextColor="#a3a3a3"
        className={`h-14 rounded-2xl border border-line dark:border-[#262626] px-4 text-base text-ink dark:text-paper ${className}`}
        {...rest}
      />
      {error ? <Text variant="muted" className="text-red-500">{error}</Text> : null}
    </View>
  );
});
