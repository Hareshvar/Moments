import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';

import { supabase } from '@/lib/supabase';
import type { Database } from '@/types/database';

import { messagesKeys, toMessage, upsertMessageInCache } from './api';

type MessageRow = Database['public']['Tables']['messages']['Row'];

/**
 * Live messages for one open chat: new photos and texts, and deletions.
 *
 * After every (re)connect, for example when the phone wakes or the network changes,
 * the chat refetches so nothing sent in the meantime is missed (SEND-10, SEND-11).
 * Realtime applies the row rules, so only members hear about a chat.
 */
export function useChatRealtime(
  chatId: string | undefined,
  /** Called for each message that arrives while the chat is open. */
  onArrive?: (messageId: string, senderId: string) => void,
): void {
  const queryClient = useQueryClient();
  const onArriveRef = useRef(onArrive);
  useEffect(() => {
    onArriveRef.current = onArrive;
  });

  useEffect(() => {
    if (!chatId) return;

    // A fresh topic each time; see the note in connections/realtime.ts.
    const topic = `chat:${chatId}:${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
    const filter = `chat_id=eq.${chatId}`;

    const channel = supabase
      .channel(topic)
      .on<MessageRow>(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'messages', filter },
        (payload) => {
          const message = toMessage(payload.new);
          upsertMessageInCache(queryClient, message);
          onArriveRef.current?.(message.id, message.senderId);
        },
      )
      .on<MessageRow>(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'messages', filter },
        (payload) => upsertMessageInCache(queryClient, toMessage(payload.new)),
      )
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          queryClient.invalidateQueries({ queryKey: messagesKeys.chat(chatId) });
        }
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [chatId, queryClient]);
}
