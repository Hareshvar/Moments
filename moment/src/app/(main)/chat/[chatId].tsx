import * as Crypto from 'expo-crypto';
import { router, useLocalSearchParams, type Href } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ListViewToken,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Glass, Icon, PressableScale, StateView, Text } from '@/components/ui';
import { useAuth } from '@/features/auth/AuthProvider';
import { chatTitle, useChat, type ChatSummary } from '@/features/chats/api';
import { ChatAvatar } from '@/features/chats/ChatRow';
import { ChatSettingsSheet } from '@/features/chats/ChatSettingsSheet';
import { personName } from '@/features/connections/api';
import {
  compareNewestFirst,
  useDeleteMessage,
  useMessages,
  type Message,
} from '@/features/messages/api';
import { Arrival } from '@/features/messages/Arrival';
import { Composer } from '@/features/messages/Composer';
import { CoveredCard } from '@/features/messages/CoveredCard';
import {
  cancel,
  localImageFor,
  queueText,
  retry,
  useOutbox,
  type OutboxItem,
} from '@/features/messages/outbox';
import { MomentPair } from '@/features/messages/MomentPair';
import { pairReplies } from '@/features/messages/pairs';
import { PhotoCard } from '@/features/messages/PhotoCard';
import { useChatRealtime } from '@/features/messages/realtime';
import { ReplyChip } from '@/features/messages/ReplyChip';
import { markSeen } from '@/features/messages/seen';
import { DeletedNote, TextBubble } from '@/features/messages/TextBubble';
import { confirmAsync, notify } from '@/lib/confirm';
import { isNetworkError, loadErrorState } from '@/lib/errors';
import { activeLabel, agoTime } from '@/lib/time';
import { maxContentWidth } from '@/theme/tokens';
import { usePalette } from '@/theme/use-scheme';

/** Closer than this to the newest message counts as "at the bottom". */
const BOTTOM_SLOP = 48;

type Item =
  | { type: 'message'; key: string; message: Message }
  /** Side-by-side layout: a reply next to the photo it answers (Implementation 7b). */
  | { type: 'pair'; key: string; original: Message; reply: Message }
  | { type: 'pending'; key: string; pending: OutboxItem };

/** Chat screen, Stitch `chat_riya`: photos and texts in one timeline, newest at the bottom. */
export default function Chat() {
  const { chatId } = useLocalSearchParams<{ chatId: string }>();
  const { session } = useAuth();
  const myId = session?.user.id;
  const insets = useSafeAreaInsets();
  const chat = useChat(chatId, myId);

  const back = () => (router.canGoBack() ? router.back() : router.replace('/chats'));

  let body;
  if (chat.isPending) {
    body = <StateView kind="loading" />;
  } else if (chat.isError && !chat.data) {
    body = (
      <StateView
        {...loadErrorState(chat.error)}
        action={{ label: 'Try again', onPress: () => chat.refetch() }}
      />
    );
  } else if (!chat.data) {
    // Not found, or not yours: the row rules return nothing either way.
    body = (
      <StateView
        kind="empty"
        title="this chat isn't available"
        message="it may have been removed, or it isn't yours"
        icon="chat-bubble-outline"
        action={{ label: 'Back to chats', onPress: () => router.replace('/chats') }}
      />
    );
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      className="flex-1 bg-light-background dark:bg-dark-background"
    >
      {body ? (
        <View
          className="flex-1"
          style={{ paddingTop: insets.top + 64, paddingBottom: insets.bottom }}
        >
          <View
            className="w-full flex-1 self-center px-page-margin"
            style={{ maxWidth: maxContentWidth }}
          >
            {body}
          </View>
        </View>
      ) : (
        <Timeline chat={chat.data!} myId={myId!} />
      )}
      <Header chat={chat.data ?? null} onBack={back} />
    </KeyboardAvoidingView>
  );
}

// ---------------------------------------------------------------------------

function Header({ chat, onBack }: { chat: ChatSummary | null; onBack: () => void }) {
  const insets = useSafeAreaInsets();
  const palette = usePalette();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const title = chat ? chatTitle(chat) : '';
  const other = chat?.type === 'direct' ? chat.others[0] : undefined;
  // Nothing at all if they haven't opened the app since you connected (CHAT-12).
  const active = chat && other ? activeLabel(other.lastActiveAt, chat.createdAt) : null;

  return (
    <Glass
      className="absolute left-0 right-0 top-0"
      fillClassName="bg-light-background/80 dark:bg-dark-background/80"
      style={{ paddingTop: insets.top }}
    >
      <View
        className="w-full flex-row items-center gap-sm self-center px-page-margin py-sm"
        style={{ maxWidth: maxContentWidth }}
      >
        <Button
          variant="icon"
          icon="arrow-back-ios-new"
          iconSize={20}
          accessibilityLabel="Back to Chats"
          onPress={onBack}
        />
        {chat ? (
          // Tap the name for this chat's settings: privacy mode and the widget.
          <Pressable
            onPress={() => setSettingsOpen(true)}
            accessibilityRole="button"
            accessibilityLabel={`${title}${chat.myPrivacy ? ', privacy mode on' : ''}`}
            accessibilityHint="Opens privacy, replies and widget settings for this chat"
            className="min-h-[44px] flex-1 flex-row items-center gap-sm"
          >
            <ChatAvatar chat={chat} size={40} />
            <View className="min-w-0 flex-1">
              <View className="flex-row items-center gap-xs">
                <Text
                  variant="headline"
                  tone="none"
                  numberOfLines={1}
                  accessibilityRole="header"
                  className="shrink text-light-on-background dark:text-dark-on-background"
                >
                  {title}
                </Text>
                {chat.myPrivacy ? (
                  <Icon name="lock" size={14} color={palette.onSurfaceMuted} />
                ) : null}
              </View>
              {chat.type === 'group' ? (
                <Text variant="label-sm" tone="muted" numberOfLines={1}>
                  {chat.others.length + 1} people
                </Text>
              ) : active ? (
                <Text variant="label-sm" tone="muted" numberOfLines={1}>
                  {active}
                </Text>
              ) : null}
            </View>
          </Pressable>
        ) : null}
      </View>
      {chat ? (
        <ChatSettingsSheet
          chat={chat}
          visible={settingsOpen}
          onClose={() => setSettingsOpen(false)}
        />
      ) : null}
    </Glass>
  );
}

// ---------------------------------------------------------------------------

function Timeline({ chat, myId }: { chat: ChatSummary; myId: string }) {
  const insets = useSafeAreaInsets();
  const palette = usePalette();
  const messages = useMessages(chat.id, myId);
  const outbox = useOutbox(chat.id);
  const deleteMessage = useDeleteMessage();
  const listRef = useRef<FlatList<Item>>(null);

  const title = chatTitle(chat);
  const nameOf = useCallback(
    (senderId: string) => {
      const person = chat.others.find((p) => p.id === senderId);
      return person ? personName(person) : title;
    },
    [chat.others, title],
  );

  // Messages that arrive while the chat is open fade and scale in.
  const [arrived, setArrived] = useState<ReadonlySet<string>>(() => new Set());
  useChatRealtime(chat.id, {
    onInsert: (m) => setArrived((prev) => new Set(prev).add(m.id)),
  });

  // --- Newest at the bottom, without jumping while you read older ones (CHAT-06) --------

  const server = useMemo(
    () => (messages.data?.pages.flat() ?? []).slice().sort(compareNewestFirst),
    [messages.data],
  );

  const [atBottom, setAtBottom] = useState(true);
  /** While scrolled up, newer messages wait behind a "new moment ↓" pill. */
  const [frozenAt, setFrozenAt] = useState<Message | null>(null);

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    // The list is inverted, so offset 0 is the newest message.
    const bottom = e.nativeEvent.contentOffset.y <= BOTTOM_SLOP;
    if (bottom === atBottom) return;
    setAtBottom(bottom);
    setFrozenAt(bottom ? null : (server[0] ?? null));
  };

  const visibleServer = frozenAt
    ? server.filter((m) => compareNewestFirst(m, frozenAt) >= 0)
    : server;
  const waitingBelow = server.length - visibleServer.length;

  const scrollToNewest = () => {
    setFrozenAt(null);
    setAtBottom(true);
    listRef.current?.scrollToOffset({ offset: 0, animated: true });
  };

  // Something you just sent always brings you back down.
  const outboxCount = outbox.length;
  const lastOutboxCount = useRef(outboxCount);
  useEffect(() => {
    if (outboxCount > lastOutboxCount.current) scrollToNewest();
    lastOutboxCount.current = outboxCount;
  });

  const items = useMemo<Item[]>(() => {
    const saved = new Set(server.map((m) => m.id));
    const pending = outbox
      .filter((p) => !saved.has(p.id))
      .sort((a, b) => (a.queuedAt < b.queuedAt ? 1 : -1))
      .map<Item>((p) => ({ type: 'pending', key: p.id, pending: p }));
    // Side by side: each pair sits where its reply is (Implementation 7b, PAIR-01–04).
    const timeline =
      chat.myReplyLayout === 'side_by_side'
        ? pairReplies(visibleServer).map<Item>((e) =>
            e.kind === 'pair'
              ? { type: 'pair', key: e.reply.id, original: e.original, reply: e.reply }
              : { type: 'message', key: e.message.id, message: e.message },
          )
        : visibleServer.map<Item>((m) => ({ type: 'message', key: m.id, message: m }));
    return [...pending, ...timeline];
  }, [server, visibleServer, outbox, chat.myReplyLayout]);

  // --- Actions ---------------------------------------------------------------

  const openCamera = () => router.push(`/camera?chatId=${chat.id}` as Href);
  const openViewer = (messageId: string) =>
    router.push(`/view?chatId=${chat.id}&messageId=${messageId}` as Href);

  /** Covered: your partner's photo, privacy on, not revealed yet (Implementation 4.6). */
  const isCovered = (m: Message) =>
    chat.myPrivacy && m.kind === 'photo' && m.senderId !== myId && !m.seenByMe && !m.deletedAt;

  // A clear photo from your partner that stays on screen for about a second counts as
  // seen, so reading the chat clears the unread dot (VIEW-06). Covered ones need scratching.
  const isCoveredRef = useRef(isCovered);
  useEffect(() => {
    isCoveredRef.current = isCovered;
  });
  // Stable for the list's lifetime, as FlatList requires.
  const [onViewableItemsChanged] = useState(
    () =>
      ({ viewableItems }: { viewableItems: ListViewToken[] }) => {
        const clearUnseen = (m: Message) =>
          m.kind === 'photo' &&
          m.senderId !== myId &&
          !m.seenByMe &&
          !m.deletedAt &&
          !isCoveredRef.current(m);
        const ids = viewableItems.flatMap(({ item }) => {
          const it = item as Item | undefined;
          if (it?.type === 'message') return clearUnseen(it.message) ? [it.message.id] : [];
          if (it?.type === 'pair') {
            return [it.original, it.reply].filter(clearUnseen).map((m) => m.id);
          }
          return [];
        });
        if (ids.length > 0) markSeen(chat.id, ids);
      },
  );
  const [viewability] = useState(() => ({
    itemVisiblePercentThreshold: 60,
    minimumViewTime: 1000,
  }));

  // --- "Replying to": scroll to the original, loading older messages until it's found (REP-07)

  const scrollTarget = useRef<string | null>(null);

  /** Scrolls to the target if it's loaded; otherwise asks for the next older page. */
  const seekTarget = (list: Item[]) => {
    const target = scrollTarget.current;
    if (!target) return;
    // An original inside a moment pair is found by the pair.
    const index = list.findIndex(
      (it) => it.key === target || (it.type === 'pair' && it.original.id === target),
    );
    if (index >= 0) {
      scrollTarget.current = null;
      listRef.current?.scrollToIndex({ index, viewPosition: 0.5, animated: true });
    } else if (messages.hasNextPage) {
      if (!messages.isFetchingNextPage) void messages.fetchNextPage();
    } else {
      scrollTarget.current = null;
    }
  };

  const scrollToMessage = (messageId: string | null) => {
    if (!messageId) return;
    scrollTarget.current = messageId;
    seekTarget(items);
  };

  // Each older page that arrives gets another look.
  useEffect(() => {
    seekTarget(items);
    // Only when the loaded messages change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items]);

  const sendText = (text: string) =>
    queueText({ id: Crypto.randomUUID(), chatId: chat.id, senderId: myId, text });

  const confirmDelete = async (message: Message) => {
    const ok = await confirmAsync({
      title: message.kind === 'photo' ? 'delete this moment?' : 'delete this message?',
      message: 'it disappears for both of you',
      confirmLabel: 'Delete',
      destructive: true,
    });
    if (!ok) return;
    deleteMessage.mutate(message, {
      onError: (error) =>
        notify(
          isNetworkError(error) ? "can't delete while offline" : "couldn't delete that, try again",
        ),
    });
  };

  const confirmCancel = async (pending: OutboxItem) => {
    const ok = await confirmAsync({
      title: pending.kind === 'photo' ? 'stop sending this moment?' : 'stop sending this message?',
      confirmLabel: 'Delete',
      cancelLabel: 'Keep',
      destructive: true,
    });
    // Nothing is saved (DEL-07).
    if (ok) cancel(pending.id);
  };

  // --- Rendering -------------------------------------------------------------

  const renderItem = ({ item }: { item: Item }) => {
    if (item.type === 'pending') {
      const p = item.pending;
      const pending = {
        status: p.status,
        progress: p.progress,
        error: p.error,
        onRetry: () => retry(p.id),
      };
      return (
        <Arrival animate>
          {p.kind === 'photo' ? (
            <View className="gap-xs">
              {p.replyTo ? (
                <ReplyChip
                  replyTo={p.replyTo}
                  myId={myId}
                  privacy={chat.myPrivacy}
                  align="end"
                  onPress={() => scrollToMessage(p.replyTo)}
                />
              ) : null}
              <PhotoCard
                path={null}
                localUri={p.localUri}
                caption={p.body}
                time="just now"
                mine
                who="your photo"
                pending={pending}
                onLongPress={() => void confirmCancel(p)}
              />
            </View>
          ) : (
            <TextBubble
              text={p.body ?? ''}
              mine
              label="you, just now"
              pending={pending}
              onLongPress={() => void confirmCancel(p)}
            />
          )}
        </Arrival>
      );
    }

    if (item.type === 'pair') {
      const { original, reply } = item;
      return (
        <Arrival animate={arrived.has(reply.id)}>
          {chat.type === 'group' && reply.senderId !== myId ? (
            <SenderName name={nameOf(reply.senderId)} />
          ) : null}
          <MomentPair
            original={original}
            reply={reply}
            myId={myId}
            isCovered={isCovered}
            nameOf={(id) => (id === myId ? 'you' : nameOf(id))}
            onOpen={openViewer}
            onLongPress={(msg) => void confirmDelete(msg)}
          />
        </Arrival>
      );
    }

    const m = item.message;
    const mine = m.senderId === myId;
    const time = agoTime(m.createdAt);
    let content;
    if (m.deletedAt) {
      content = <DeletedNote kind={m.kind} mine={mine} />;
    } else if (m.kind === 'photo') {
      const card = isCovered(m) ? (
        <CoveredCard
          blurPath={m.blurPath}
          time={time}
          from={nameOf(m.senderId)}
          onPress={() => openViewer(m.id)}
        />
      ) : (
        <PhotoCard
          path={m.photoPath}
          localUri={mine ? localImageFor(m.id) : null}
          caption={m.body}
          time={time}
          mine={mine}
          who={mine ? 'your photo' : `photo from ${nameOf(m.senderId)}`}
          onPress={() => openViewer(m.id)}
          // Only your own messages can be deleted (DEL-02).
          onLongPress={mine ? () => void confirmDelete(m) : undefined}
        />
      );
      content = m.replyTo ? (
        <View className="gap-xs">
          <ReplyChip
            replyTo={m.replyTo}
            myId={myId}
            privacy={chat.myPrivacy}
            align={mine ? 'end' : 'start'}
            onPress={() => scrollToMessage(m.replyTo)}
          />
          {card}
        </View>
      ) : (
        card
      );
    } else {
      content = (
        <TextBubble
          text={m.body ?? ''}
          mine={mine}
          label={`${mine ? 'you' : nameOf(m.senderId)}, ${time}`}
          onLongPress={mine ? () => void confirmDelete(m) : undefined}
        />
      );
    }
    return (
      <Arrival animate={arrived.has(m.id)}>
        {chat.type === 'group' && !mine && !m.deletedAt ? (
          <SenderName name={nameOf(m.senderId)} />
        ) : null}
        {content}
      </Arrival>
    );
  };

  let list;
  if (messages.isPending) {
    list = <StateView kind="loading" />;
  } else if (messages.isError && !messages.data) {
    list = (
      <StateView
        {...loadErrorState(messages.error)}
        action={{ label: 'Try again', onPress: () => messages.refetch() }}
      />
    );
  } else if (items.length === 0) {
    // CHAT-01.
    list = (
      <StateView
        kind="empty"
        title="no moments yet"
        message="send the first one"
        icon="photo-camera"
        action={{ label: 'Send a moment', onPress: openCamera }}
      />
    );
  } else {
    list = (
      <FlatList
        ref={listRef}
        inverted
        data={items}
        keyExtractor={(item) => item.key}
        renderItem={renderItem}
        ItemSeparatorComponent={() => <View className="h-md" />}
        onScroll={onScroll}
        scrollEventThrottle={32}
        onViewableItemsChanged={onViewableItemsChanged}
        viewabilityConfig={viewability}
        onScrollToIndexFailed={({ index, averageItemLength }) => {
          // Not measured yet: jump close, then try again.
          listRef.current?.scrollToOffset({ offset: index * averageItemLength, animated: false });
          setTimeout(
            () => listRef.current?.scrollToIndex({ index, viewPosition: 0.5, animated: true }),
            120,
          );
        }}
        // Older messages load as you scroll up, 30 at a time (CHAT-08). The list is inverted,
        // so they're added above what you're reading and it doesn't move (CHAT-07).
        onEndReached={() => {
          if (messages.hasNextPage && !messages.isFetchingNextPage) void messages.fetchNextPage();
        }}
        onEndReachedThreshold={0.6}
        ListFooterComponent={
          messages.isFetchingNextPage ? (
            <View className="items-center py-lg">
              <ActivityIndicator color={palette.primary} />
            </View>
          ) : undefined
        }
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        showsVerticalScrollIndicator={false}
        // Inverted: top padding sits above the composer, bottom padding below the header.
        contentContainerStyle={{ paddingTop: 12, paddingBottom: insets.top + 76 }}
        initialNumToRender={8}
        windowSize={9}
      />
    );
  }

  return (
    <View className="flex-1">
      <View
        className="w-full flex-1 self-center px-page-margin"
        style={{
          maxWidth: maxContentWidth,
          paddingTop: items.length === 0 ? insets.top + 64 : 0,
        }}
      >
        {list}
      </View>

      {waitingBelow > 0 ? (
        <View
          className="absolute left-0 right-0 items-center"
          style={{ bottom: insets.bottom + 84 }}
        >
          <PressableScale
            onPress={scrollToNewest}
            accessibilityRole="button"
            accessibilityLabel={
              waitingBelow === 1 ? 'New moment. Show it' : `${waitingBelow} new. Show them`
            }
            className="rounded-pill shadow-md"
          >
            <Glass
              fillClassName="bg-light-surface/90 dark:bg-dark-surface/90"
              className="flex-row items-center gap-xs rounded-pill px-lg py-sm"
            >
              <Text variant="footnote" weight={600}>
                new moment
              </Text>
              <Icon name="arrow-downward" size={16} color={palette.onSurface} />
            </Glass>
          </PressableScale>
        </View>
      ) : null}

      <View className="w-full self-center" style={{ maxWidth: maxContentWidth }}>
        <Composer onSendText={sendText} onOpenCamera={openCamera} bottomInset={insets.bottom} />
      </View>
    </View>
  );
}

/** Who sent it, over other people's messages in a group. */
function SenderName({ name }: { name: string }) {
  return (
    <Text variant="label-sm" tone="muted" numberOfLines={1} className="mb-xs px-sm">
      {name}
    </Text>
  );
}
