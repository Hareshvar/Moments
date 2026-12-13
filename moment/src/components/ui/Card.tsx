import type { ReactNode } from 'react';
import type { PressableProps, StyleProp, ViewStyle } from 'react-native';

import { Glass } from './Glass';
import { PressableScale } from './PressableScale';

type ElevatedProps = {
  /** `card-elevated`: a still glass card. */
  variant?: 'elevated';
  children: ReactNode;
  className?: string;
  style?: StyleProp<ViewStyle>;
};

type InteractiveProps = Omit<PressableProps, 'children' | 'style'> & {
  /** `card-interactive`: a tappable glass row, e.g. a chat in the chats list. */
  variant: 'interactive';
  children: ReactNode;
  className?: string;
  style?: StyleProp<ViewStyle>;
};

export type CardProps = ElevatedProps | InteractiveProps;

/** Glass card: surface at 70% with blur, 24 pt corners, soft shadow. */
export function Card(props: CardProps) {
  if (props.variant === 'interactive') {
    const { children, className, style, ...rest } = props;
    return (
      <PressableScale
        scaleTo={0.98}
        accessibilityRole="button"
        className="rounded-card shadow-sm"
        {...rest}
      >
        <Glass
          className={['min-h-[76px] flex-row items-center gap-md rounded-card p-md', className]
            .filter(Boolean)
            .join(' ')}
          style={style}
        >
          {children}
        </Glass>
      </PressableScale>
    );
  }

  const { children, className, style } = props;
  return (
    <Glass
      className={['rounded-card p-lg shadow-sm', className].filter(Boolean).join(' ')}
      style={style}
    >
      {children}
    </Glass>
  );
}
