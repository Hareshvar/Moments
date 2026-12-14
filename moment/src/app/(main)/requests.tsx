import { router } from 'expo-router';
import { RefreshControl, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PageHeader } from '@/components/PageHeader';
import { StateView } from '@/components/ui';
import { useAuth } from '@/features/auth/AuthProvider';
import { useIncomingRequests } from '@/features/connections/api';
import { RequestRow } from '@/features/connections/RequestRow';
import { isNetworkError } from '@/lib/errors';
import { maxContentWidth } from '@/theme/tokens';

/** Incoming connection requests: the Requests section of `Moment_Design.md` 5.3, on its own. */
export default function Requests() {
  const { session } = useAuth();
  const insets = useSafeAreaInsets();
  const requests = useIncomingRequests(session?.user.id);

  let body;
  if (requests.isPending) {
    body = <StateView kind="loading" />;
  } else if (requests.isError && !requests.data) {
    body = (
      <StateView
        kind={isNetworkError(requests.error) ? 'offline' : 'error'}
        action={{ label: 'Try again', onPress: () => requests.refetch() }}
      />
    );
  } else if (requests.data.length === 0) {
    body = (
      <StateView
        kind="empty"
        title="no requests right now"
        message="when someone asks to connect, they'll show up here"
        icon="mark-email-read"
        action={{ label: 'Find people', onPress: () => router.replace('/search') }}
      />
    );
  } else {
    body = (
      <View className="gap-md">
        {requests.data.map((r) => (
          <RequestRow key={r.id} request={r} />
        ))}
      </View>
    );
  }

  return (
    <ScrollView
      className="flex-1 bg-light-background dark:bg-dark-background"
      contentContainerStyle={{
        flexGrow: 1,
        paddingTop: insets.top,
        paddingBottom: insets.bottom + 32,
      }}
      refreshControl={
        <RefreshControl
          refreshing={requests.isRefetching && !requests.isPending}
          onRefresh={() => void requests.refetch()}
        />
      }
    >
      <View
        className="w-full flex-1 gap-lg self-center px-page-margin"
        style={{ maxWidth: maxContentWidth }}
      >
        <PageHeader title="Requests" back />
        {body}
      </View>
    </ScrollView>
  );
}
