import { View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { colors } from '@/theme/tokens';

type Props = {
  /** 0 to 1. */
  progress: number;
  size?: number;
  stroke?: number;
};

/** Small ring that fills as a photo uploads (SEND-07). White, for use over photos. */
export function ProgressRing({ progress, size = 22, stroke = 2.5 }: Props) {
  const r = (size - stroke) / 2;
  const circumference = 2 * Math.PI * r;
  // Never quite empty, so the ring reads as "working" from the first moment.
  const shown = Math.max(0.08, Math.min(1, progress));

  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel="Sending"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(shown * 100) }}
      style={{ width: size, height: size }}
    >
      <Svg width={size} height={size}>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke="rgba(255,255,255,0.3)"
          strokeWidth={stroke}
          fill="none"
        />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={colors.light.surface}
          strokeWidth={stroke}
          strokeLinecap="round"
          fill="none"
          strokeDasharray={`${circumference} ${circumference}`}
          strokeDashoffset={circumference * (1 - shown)}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>
    </View>
  );
}
