import { View, Text as RNText } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { ReactNode } from 'react';

type Props = {
  title: string;
  subtitle?: string;
  rightAction?: ReactNode;
  color?: string;
  textColor?: string;
};

export function ArcHeader({
  title,
  subtitle,
  rightAction,
  color = '#3B5970',
  textColor = '#EEEBE6',
}: Props) {
  const insets = useSafeAreaInsets();
  const topInset = insets.top;
  const contentHeight = 60;
  const arcHeight = 40;
  const totalHeight = topInset + contentHeight + arcHeight;

  return (
    <View style={{ height: totalHeight }}>
      <Svg
        width="100%"
        height={totalHeight}
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        style={{ position: 'absolute', top: 0, left: 0 }}
      >
        <Path d="M 0 0 L 100 0 L 100 72 Q 50 108 0 72 Z" fill={color} />
      </Svg>
      <View
        style={{
          paddingTop: topInset + 12,
          paddingHorizontal: 24,
        }}
        className="flex-row items-start justify-between"
      >
        <View className="flex-1">
          <RNText style={{ color: textColor, fontSize: 28, fontWeight: '700' }}>
            {title}
          </RNText>
          {subtitle ? (
            <RNText style={{ color: textColor, opacity: 0.75 }}>{subtitle}</RNText>
          ) : null}
        </View>
        {rightAction}
      </View>
    </View>
  );
}
