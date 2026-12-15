import { Pressable, View } from 'react-native';

import { Glass, Text } from '@/components/ui';

import { webWrap, type PendingState } from './PhotoCard';

type Props = {
  text: string;
  mine: boolean;
  /** For VoiceOver, e.g. "Riya, 5m ago". */
  label: string;
  pending?: PendingState;
  onLongPress?: () => void;
};

/**
 * Text bubble from `chat_riya`: up to 78% wide, 24 pt corners. Theirs is glass on the
 * left; yours is `surface-container` on the right. Links stay plain text (CHAT-04).
 */
export function TextBubble({ text, mine, label, pending, onLongPress }: Props) {
  const body = (
    <Text style={webWrap ?? undefined} selectable={!onLongPress}>
      {text}
    </Text>
  );

  return (
    <View className={['max-w-[78%] gap-xs', mine ? 'items-end self-end' : 'self-start'].join(' ')}>
      <Pressable
        onLongPress={onLongPress}
        delayLongPress={350}
        disabled={!onLongPress}
        accessible
        accessibilityLabel={`${text}. ${label}`}
        accessibilityActions={onLongPress ? [{ name: 'longpress', label: 'Delete' }] : undefined}
        onAccessibilityAction={(e) => {
          if (e.nativeEvent.actionName === 'longpress') onLongPress?.();
        }}
        className={pending && pending.status !== 'failed' ? 'opacity-70' : undefined}
      >
        {mine ? (
          <View className="rounded-card bg-light-surface-container px-lg py-md dark:bg-dark-surface-container">
            {body}
          </View>
        ) : (
          <View className="rounded-card shadow-sm">
            <Glass className="rounded-card px-lg py-md">{body}</Glass>
          </View>
        )}
      </Pressable>
      {pending ? <PendingLine pending={pending} /> : null}
    </View>
  );
}

function PendingLine({ pending }: { pending: PendingState }) {
  if (pending.status === 'sending') {
    return (
      <Text variant="label-sm" tone="muted" className="px-sm">
        sending...
      </Text>
    );
  }
  return (
    <View className="flex-row items-center gap-xs px-sm">
      <Text variant="label-sm" tone={pending.status === 'failed' ? 'error' : 'muted'}>
        {pending.status === 'waiting' ? 'waiting for connection' : (pending.error ?? 'not sent')}
      </Text>
      <Text variant="label-sm" tone="muted">
        ·
      </Text>
      <Pressable
        onPress={pending.onRetry}
        accessibilityRole="button"
        accessibilityLabel="Retry sending"
        hitSlop={12}
      >
        <Text variant="label-sm" weight={700} tone="primary">
          Retry
        </Text>
      </Pressable>
    </View>
  );
}

/** What's left of a deleted message, for both people (DEL-01). */
export function DeletedNote({ kind, mine }: { kind: 'photo' | 'text'; mine: boolean }) {
  return (
    <View
      className={[
        'rounded-pill border border-light-surface-container px-lg py-sm dark:border-dark-surface-container',
        mine ? 'self-end' : 'self-start',
      ].join(' ')}
    >
      <Text variant="footnote" tone="muted" className="italic">
        {kind === 'photo' ? 'moment deleted' : 'message deleted'}
      </Text>
    </View>
  );
}
