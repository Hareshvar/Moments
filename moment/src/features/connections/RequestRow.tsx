import { router, type Href } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Button, Text } from '@/components/ui';
import { isNetworkError } from '@/lib/errors';

import { personName, useRespondToRequest, type IncomingRequest } from './api';
import { PersonRow } from './PersonRow';

type RequestRowProps = {
  request: IncomingRequest;
  /** Open the new chat after accepting. On by default. */
  openChatOnAccept?: boolean;
};

/** An incoming request: "Accept" gradient pill and "Decline" plain text (Implementation 2.2). */
export function RequestRow({ request, openChatOnAccept = true }: RequestRowProps) {
  const respond = useRespondToRequest();
  const [error, setError] = useState<string | null>(null);
  const [answer, setAnswer] = useState<'accept' | 'decline' | null>(null);
  const name = personName(request.from);

  function reply(accept: boolean) {
    if (respond.isPending) return;
    setError(null);
    setAnswer(accept ? 'accept' : 'decline');
    respond.mutate(
      { requestId: request.id, accept },
      {
        onSuccess: (chatId) => {
          if (accept && chatId && openChatOnAccept) {
            router.push(`/chat/${chatId}` as Href);
          }
        },
        onError: (e) => {
          setAnswer(null);
          setError(
            isNetworkError(e)
              ? "you're offline. try again in a moment"
              : "that didn't work. try again",
          );
        },
      },
    );
  }

  return (
    <View className="gap-xs">
      <PersonRow
        person={request.from}
        trailing={
          <>
            <Button
              variant="text"
              label="Decline"
              accessibilityLabel={`Decline ${name}`}
              loading={respond.isPending && answer === 'decline'}
              disabled={respond.isPending}
              onPress={() => reply(false)}
              className="px-sm"
            />
            <Button
              size="sm"
              label="Accept"
              accessibilityLabel={`Accept ${name}`}
              loading={respond.isPending && answer === 'accept'}
              disabled={respond.isPending}
              onPress={() => reply(true)}
            />
          </>
        }
      />
      {error ? (
        <Text variant="footnote" tone="error" className="px-lg" accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}
    </View>
  );
}
