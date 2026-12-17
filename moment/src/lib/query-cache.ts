import AsyncStorage from '@react-native-async-storage/async-storage';
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';
import { QueryClient, type Query } from '@tanstack/react-query';
import type { PersistQueryClientOptions } from '@tanstack/react-query-persist-client';

const DAY = 24 * 60 * 60 * 1000;

/**
 * Saved on the phone so the app opens with your chats even offline (NET-01). Only
 * what's useful offline is kept: your profile, the chats list and loaded messages.
 * Photo addresses expire after 10 minutes, so they're never saved.
 */
const SAVED_ROOTS = new Set(['profile', 'chats', 'messages']);

export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: 1,
        staleTime: 30_000,
        // Kept long enough to be saved and restored; each screen still refetches.
        gcTime: DAY,
      },
    },
  });
}

export const persistOptions: Omit<PersistQueryClientOptions, 'queryClient'> = {
  // AsyncStorage uses the browser's storage on web.
  persister: createAsyncStoragePersister({ storage: AsyncStorage, key: 'moment-query-cache' }),
  maxAge: 7 * DAY,
  // Bump when saved data changes shape, so an old copy is thrown away. Saved data must
  // be plain JSON: a Map or Set comes back as `{}` and breaks the screen that reads it.
  buster: 'phase7-2',
  dehydrateOptions: {
    shouldDehydrateQuery: (query: Query) =>
      query.state.status === 'success' && SAVED_ROOTS.has(String(query.queryKey[0])),
  },
};
