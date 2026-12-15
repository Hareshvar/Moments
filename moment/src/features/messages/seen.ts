import type { QueryClient } from '@tanstack/react-query';
import { AppState, Platform } from 'react-native';

import { chatsKeys } from '@/features/chats/api';
import { supabase } from '@/lib/supabase';

import { markSeenInCache } from './api';

/**
 * Marks photos as seen. The app shows them as seen straight away; the server is told
 * in the background, and anything that fails offline is sent again when the connection
 * or the app comes back (VIEW-09). The server ignores your own photos (VIEW-07).
 */
let queryClient: QueryClient | null = null;
/** Message id → chat id, waiting to reach the server. */
const waiting = new Map<string, string>();
let flushing = false;

export function bindSeen(client: QueryClient): void {
  queryClient = client;
}

export function markSeen(chatId: string, messageIds: string[]): void {
  if (messageIds.length === 0) return;
  if (queryClient) markSeenInCache(queryClient, chatId, messageIds);
  for (const id of messageIds) waiting.set(id, chatId);
  void flush();
}

async function flush(): Promise<void> {
  if (flushing || waiting.size === 0) return;
  flushing = true;
  const ids = [...waiting.keys()];
  try {
    const { error } = await supabase.rpc('mark_seen', { message_ids: ids });
    if (error) throw error;
    for (const id of ids) waiting.delete(id);
    // The unread dot and badges recount from the server.
    queryClient?.invalidateQueries({ queryKey: chatsKeys.unseen });
  } catch {
    // Left in `waiting`; tried again on the next online or foreground event.
  } finally {
    flushing = false;
  }
  // Anything marked while this request was running.
  if (ids.some((id) => !waiting.has(id)) && waiting.size > 0) void flush();
}

/** Forgets what's waiting, on sign out. */
export function clearSeen(): void {
  waiting.clear();
}

if (Platform.OS === 'web') {
  if (typeof window !== 'undefined') window.addEventListener('online', () => void flush());
} else {
  AppState.addEventListener('change', (state) => {
    if (state === 'active') void flush();
  });
}
