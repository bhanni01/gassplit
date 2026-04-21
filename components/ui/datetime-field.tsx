import { useState } from 'react';
import { Platform, Pressable, View, useColorScheme } from 'react-native';
import DateTimePicker, { type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { Text } from './text';

type Props = {
  label?: string;
  value: Date;
  onChange: (d: Date) => void;
  minimumDate?: Date;
};

function formatDateTime(d: Date): string {
  return d.toLocaleString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function DateTimeField({ label, value, onChange, minimumDate }: Props) {
  const scheme = useColorScheme();
  const tint = scheme === 'dark' ? '#fafafa' : '#0a0a0a';
  const [show, setShow] = useState<'date' | 'time' | null>(null);

  if (Platform.OS === 'ios') {
    return (
      <View className="gap-2">
        {label ? <Text variant="label">{label}</Text> : null}
        <View className="flex-row items-center justify-between h-14 rounded-2xl border border-line dark:border-[#262626] px-3">
          <Text variant="body">When</Text>
          <DateTimePicker
            mode="datetime"
            value={value}
            onChange={(_e: DateTimePickerEvent, d?: Date) => {
              if (d) onChange(d);
            }}
            display="compact"
            minimumDate={minimumDate}
            themeVariant={scheme === 'dark' ? 'dark' : 'light'}
            accentColor={tint}
          />
        </View>
      </View>
    );
  }

  return (
    <View className="gap-2">
      {label ? <Text variant="label">{label}</Text> : null}
      <Pressable
        onPress={() => setShow('date')}
        className="h-14 rounded-2xl border border-line dark:border-[#262626] px-4 justify-center"
      >
        <Text variant="body">{formatDateTime(value)}</Text>
      </Pressable>
      {show === 'date' ? (
        <DateTimePicker
          mode="date"
          value={value}
          minimumDate={minimumDate}
          onChange={(e: DateTimePickerEvent, d?: Date) => {
            setShow(null);
            if (e.type === 'set' && d) {
              const next = new Date(d);
              next.setHours(value.getHours(), value.getMinutes());
              onChange(next);
              setShow('time');
            }
          }}
        />
      ) : null}
      {show === 'time' ? (
        <DateTimePicker
          mode="time"
          value={value}
          onChange={(e: DateTimePickerEvent, d?: Date) => {
            setShow(null);
            if (e.type === 'set' && d) onChange(d);
          }}
        />
      ) : null}
    </View>
  );
}
