import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';

import { supabase } from '@/lib/supabase';
import type { Database } from '@/types/database';

import { messagesKeys, toMessage, upsertMessageInCache, type Message } from './api';

type MessageRow = Database['public']['Tables']['messages']['Row'];

type Handlers = {
  /** A message that arrived while the screen is open. */
  onInsert?: (message: Message) => void;
  /** A message that changed, e.g. was deleted (DEL-04). */
  onUpdate?: (message: Message) => void;
};

/**
 * Live messages for one open chat: new photos and texts, and deletions.
 *
 * After every (re)connect, for example when the phone wakes or the network changes,
 * the chat refetches so nothing sent in the meantime is missed (SEND-10, SEND-11).
 * Realtime applies the row rules, so only members hear about a chat.
 */
export function useChatRealtime(chatId: string | undefined, handlers?: Handlers): void {
  const queryClient = useQueryClient();
  const handlersRef = useRef(handlers);
  useEffect(() => {
    handlersRef.current = handlers;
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
          handlersRef.current?.onInsert?.(message);
        },
      )
      .on<MessageRow>(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'messages', filter },
        (payload) => {
          const message = toMessage(payload.new);
          upsertMessageInCache(queryClient, message);
          handlersRef.current?.onUpdate?.(message);
        },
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
