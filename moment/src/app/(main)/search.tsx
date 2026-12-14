import { router, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { PageHeader } from '@/components/PageHeader';
import { Button, Icon, Input, Screen, StateView, Text } from '@/components/ui';
import { useAuth } from '@/features/auth/AuthProvider';
import { sanitizeUsername, usernameProblem } from '@/features/auth/username';
import {
  personName,
  useFindUser,
  useIncomingRequests,
  useRespondToRequest,
  useSendRequest,
  type SearchResult,
} from '@/features/connections/api';
import { PersonRow, StatusPill } from '@/features/connections/PersonRow';
import { RequestRow } from '@/features/connections/RequestRow';
import { ShareInviteButton } from '@/features/connections/ShareInviteButton';
import { isNetworkError } from '@/lib/errors';
import { usePalette } from '@/theme/use-scheme';

/** Search runs this long after typing stops. */
const SEARCH_DELAY_MS = 400;

/**
 * Find people by exact username, see incoming requests, share an invite link.
 * No Stitch screen yet: built from `Moment_Design.md` 5.3 with the UI kit.
 */
export default function Search() {
  const { session } = useAuth();
  const [text, setText] = useState('');
  /** What was in the field when typing last paused. */
  const [settled, setSettled] = useState('');
  const requests = useIncomingRequests(session?.user.id);

  useEffect(() => {
    const timer = setTimeout(() => setSettled(text), SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [text]);

  // Only a complete, valid username is searched: search is exact (CONN-03).
  const query = text.length > 0 && !usernameProblem(text) && settled === text ? text : null;
  const search = useFindUser(query);
  const typing = text !== settled;

  return (
    <Screen keyboard scroll className="gap-lg pb-2xl">
      <PageHeader title="Find people" back />

      <Input
        label="Search by username"
        icon="search"
        prefix="@"
        value={text}
        onChangeText={(t) => setText(sanitizeUsername(t).value)}
        placeholder="username"
        autoCapitalize="none"
        autoCorrect={false}
        spellCheck={false}
        autoComplete="off"
        returnKeyType="search"
        onSubmitEditing={() => setSettled(text)}
        autoFocus
      />

      <View className="min-h-[96px]" accessibilityLiveRegion="polite">
        {text.length === 0 ? (
          <Hint icon="person-search" text="search a username to connect" />
        ) : usernameProblem(text) ? (
          <Hint icon="person-search" text="type their full username" />
        ) : typing || search.isPending ? (
          <StateView kind="loading" title="searching…" />
        ) : search.isError ? (
          <Hint
            icon={isNetworkError(search.error) ? 'wifi-off' : 'error-outline'}
            text={
              isNetworkError(search.error)
                ? "you're offline. try again in a moment"
                : "couldn't search right now"
            }
            action={{ label: 'Try again', onPress: () => search.refetch() }}
          />
        ) : search.data ? (
          <ResultRow result={search.data} query={query as string} />
        ) : (
          // Hidden and missing look the same (CONN-02).
          <Hint icon="person-off" text="no one with that username" />
        )}
      </View>

      {requests.data && requests.data.length > 0 ? (
        <View className="gap-md">
          <Text variant="title-2" accessibilityRole="header">
            Requests
          </Text>
          {requests.data.map((r) => (
            <RequestRow key={r.id} request={r} />
          ))}
        </View>
      ) : null}

      <View className="flex-1 justify-end pt-xl">
        <ShareInviteButton />
      </View>
    </Screen>
  );
}

function ResultRow({ result, query }: { result: SearchResult; query: string }) {
  const send = useSendRequest();
  const respond = useRespondToRequest();
  const [error, setError] = useState<string | null>(null);
  const name = personName(result);

  const openChat = (chatId: string) => router.push(`/chat/${chatId}` as Href);

  const onError = (e: Error) =>
    setError(
      isNetworkError(e) ? "you're offline. try again in a moment" : "that didn't work. try again",
    );

  let trailing;
  switch (result.relation) {
    case 'self':
      trailing = (
        <Text variant="footnote" weight={600} tone="primary">
          that&apos;s you ♥
        </Text>
      );
      break;
    case 'connected':
      trailing = <StatusPill label="connected" />;
      break;
    case 'requested':
      trailing = <StatusPill label="Requested" />;
      break;
    case 'incoming':
      trailing = (
        <Button
          size="sm"
          label="Accept"
          accessibilityLabel={`Accept ${name}`}
          loading={respond.isPending}
          onPress={() => {
            if (!result.requestId || respond.isPending) return;
            setError(null);
            respond.mutate(
              { requestId: result.requestId, accept: true },
              { onSuccess: (chatId) => chatId && openChat(chatId), onError },
            );
          }}
        />
      );
      break;
    default:
      trailing = (
        <Button
          size="sm"
          label="Add"
          accessibilityLabel={`Add ${name}`}
          disabled={send.isPending}
          onPress={() => {
            if (send.isPending) return;
            setError(null);
            send.mutate(query, {
              onSuccess: (r) => {
                // They had already asked you, so you're connected now (CONN-06).
                if (r.relation === 'connected' && r.chatId) openChat(r.chatId);
              },
              onError,
            });
          }}
        />
      );
  }

  return (
    <View className="gap-xs">
      <PersonRow
        person={result}
        trailing={trailing}
        onPress={
          result.relation === 'connected' && result.chatId
            ? () => openChat(result.chatId as string)
            : undefined
        }
        accessibilityHint={result.relation === 'connected' ? 'Opens your chat' : undefined}
      />
      {result.relation === 'incoming' ? (
        <Text variant="footnote" tone="muted" className="px-lg">
          {name} already asked to connect with you
        </Text>
      ) : null}
      {error ? (
        <Text variant="footnote" tone="error" className="px-lg">
          {error}
        </Text>
      ) : null}
    </View>
  );
}

function Hint({
  icon,
  text,
  action,
}: {
  icon: 'person-search' | 'person-off' | 'wifi-off' | 'error-outline';
  text: string;
  action?: { label: string; onPress: () => void };
}) {
  const palette = usePalette();
  return (
    <View className="items-center gap-sm py-lg">
      <View className="h-12 w-12 items-center justify-center rounded-full bg-light-surface-container dark:bg-dark-surface-container">
        <Icon name={icon} size={24} color={palette.onSurfaceMuted} />
      </View>
      <Text tone="muted" className="text-center">
        {text}
      </Text>
      {action ? <Button variant="text" label={action.label} onPress={action.onPress} /> : null}
    </View>
  );
}
