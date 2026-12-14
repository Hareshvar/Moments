import type { ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { maxContentWidth } from '@/theme/tokens';

type Edge = 'top' | 'bottom';

export type ScreenProps = {
  children: ReactNode;
  /** Scrolls the content. Leave off for screens that manage their own lists. */
  scroll?: boolean;
  /** Safe-area edges to pad. Defaults to both. */
  edges?: Edge[];
  /** Adds the 16 pt page margin on the sides. Off for full-bleed screens like the camera. */
  padded?: boolean;
  className?: string;
  contentStyle?: StyleProp<ViewStyle>;
  /** Moves content up when the keyboard opens, so the focused field stays visible (A11Y-07). */
  keyboard?: boolean;
  /** Leave the background transparent, for screens that draw their own behind it. */
  transparent?: boolean;
};

/**
 * Page wrapper: background colour, safe areas, 16 pt margins, and a 440 pt
 * maximum width centred on wide screens (web, iPad).
 */
export function Screen({
  children,
  scroll,
  edges = ['top', 'bottom'],
  padded = true,
  className,
  contentStyle,
  keyboard,
  transparent,
}: ScreenProps) {
  const insets = useSafeAreaInsets();
  const padding = {
    paddingTop: edges.includes('top') ? insets.top : 0,
    paddingBottom: edges.includes('bottom') ? insets.bottom : 0,
  };
  const column = [
    'w-full flex-1 self-center',
    padded ? 'px-page-margin' : '',
    className ?? '',
  ].join(' ');
  const width = { maxWidth: maxContentWidth };

  return (
    <KeyboardAvoidingView
      enabled={!!keyboard}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      className={transparent ? 'flex-1' : 'flex-1 bg-light-background dark:bg-dark-background'}
    >
      {scroll ? (
        <ScrollView
          contentContainerStyle={[{ flexGrow: 1 }, padding]}
          keyboardShouldPersistTaps="handled"
          contentInsetAdjustmentBehavior="never"
        >
          <View className={column} style={[width, contentStyle]}>
            {children}
          </View>
        </ScrollView>
      ) : (
        // Safe areas go on an outer view so they add to the screen's own
        // padding classes (e.g. `pb-2xl`) instead of replacing them.
        <View style={[{ flex: 1 }, padding]}>
          <View className={column} style={[width, contentStyle]}>
            {children}
          </View>
        </View>
      )}
    </KeyboardAvoidingView>
  );
}
