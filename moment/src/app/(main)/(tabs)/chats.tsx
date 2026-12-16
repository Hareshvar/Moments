import { router, type Href } from 'expo-router';
import { FlatList, RefreshControl, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTabBarClearance } from '@/components/TabBar';
import { Avatar, Badge, Button, Card, Icon, StateView, Text } from '@/components/ui';
import { useAuth } from '@/features/auth/AuthProvider';
import { useChatPreviews, useChats, useUnseenCounts } from '@/features/chats/api';
import { ChatRow } from '@/features/chats/ChatRow';
import { personName, useIncomingRequests, type IncomingRequest } from '@/features/connections/api';
import { loadErrorState } from '@/lib/errors';
import { maxContentWidth } from '@/theme/tokens';
import { usePalette } from '@/theme/use-scheme';

/** Stitch `chats_list`. */
export default function Chats() {
  const { session } = useAuth();
  const userId = session?.user.id;
  const insets = useSafeAreaInsets();
  const clearance = useTabBarClearance();
  const chats = useChats(userId);
  const previews = useChatPreviews(userId);
  const unseen = useUnseenCounts(userId);
  const requests = useIncomingRequests(userId);
  const requestCount = requests.data?.length ?? 0;

  const refreshing = chats.isRefetching && !chats.isPending;
  const refresh = () => {
    chats.refetch();
    previews.refetch();
    unseen.refetch();
    requests.refetch();
  };

  let body;
  if (chats.isPending) {
    body = <StateView kind="loading" />;
  } else if (chats.isError && !chats.data) {
    body = (
      <StateView
        {...loadErrorState(chats.error)}
        action={{ label: 'Try again', onPress: refresh }}
      />
    );
  }

  return (
    <View className="flex-1 bg-light-background dark:bg-dark-background">
      <View
        className="w-full flex-1 self-center px-page-margin"
        style={{ maxWidth: maxContentWidth, paddingTop: insets.top }}
      >
        <Header requestCount={requestCount} />

        {body ?? (
          <FlatList
            data={chats.data}
            keyExtractor={(c) => c.id}
            renderItem={({ item }) => (
              <ChatRow
                chat={item}
                preview={previews.data?.get(item.id) ?? null}
                unread={(unseen.data?.get(item.id) ?? 0) > 0}
                myId={userId}
                onPress={() => router.push(`/chat/${item.id}` as Href)}
              />
            )}
            ItemSeparatorComponent={() => <View className="h-md" />}
            ListHeaderComponent={
              requestCount > 0 && requests.data ? (
                <RequestsBanner requests={requests.data} />
              ) : undefined
            }
            ListFooterComponent={
              chats.data && chats.data.length > 0 ? (
                <Text variant="footnote" tone="muted" className="pt-lg text-center">
                  nothing new yet... go make one
                </Text>
              ) : undefined
            }
            ListEmptyComponent={
              // Fills the space between the title and the tab bar, so the state sits centred.
              <View className="flex-1 justify-center">
                <StateView
                  kind="empty"
                  title="no chats yet"
                  message="find your person"
                  icon="favorite-border"
                  action={{ label: 'Find your person', onPress: () => router.push('/search') }}
                />
              </View>
            }
            contentContainerStyle={{ paddingTop: 8, paddingBottom: clearance, flexGrow: 1 }}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}
            showsVerticalScrollIndicator={false}
          />
        )}
      </View>
    </View>
  );
}

function Header({ requestCount }: { requestCount: number }) {
  return (
    <View className="flex-row items-center justify-between pb-sm pt-md">
      <Text
        variant="large-title"
        tone="none"
        accessibilityRole="header"
        className="text-light-on-background dark:text-dark-on-background"
      >
        Chats
      </Text>
      <View className="flex-row items-center gap-sm">
        {/* Stitch's "+": a close-friends group (Implementation 7c). */}
        <Button
          variant="icon"
          icon="add"
          iconSize={24}
          accessibilityLabel="Create a group"
          onPress={() => router.push('/new-group' as Href)}
        />
        <View>
          <Button
            variant="icon"
            icon="person-add-alt"
            iconSize={22}
            accessibilityLabel={
              requestCount > 0 ? `Find people, ${requestCount} new requests` : 'Find people'
            }
            onPress={() => router.push('/search')}
          />
          {requestCount > 0 ? (
            <View className="absolute right-0 top-0" pointerEvents="none">
              <Badge variant="dot" />
            </View>
          ) : null}
        </View>
      </View>
    </View>
  );
}

/** "Riya wants to connect" card above the chats, opening the requests list. */
function RequestsBanner({ requests }: { requests: IncomingRequest[] }) {
  const palette = usePalette();
  const first = requests[0];
  if (!first) return null;
  const title =
    requests.length === 1
      ? `${personName(first.from)} wants to connect`
      : `${requests.length} people want to connect`;

  return (
    <View className="pb-md">
      <Card
        variant="interactive"
        onPress={() => router.push('/requests')}
        accessibilityLabel={title}
      >
        <Avatar name={personName(first.from)} size={52} />
        <View className="min-w-0 flex-1">
          <Text variant="headline" weight={700} numberOfLines={1}>
            {title}
          </Text>
          <Text variant="footnote" tone="muted" numberOfLines={1}>
            tap to accept or decline
          </Text>
        </View>
        <Badge variant="dot" />
        <Icon name="chevron-right" size={24} color={palette.onSurfaceMuted} />
      </Card>
    </View>
  );
}
