import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';

import { chatsKeys } from '@/features/chats/api';
import { supabase } from '@/lib/supabase';

import { connectionsKeys } from './api';

/**
 * Keeps requests and chats up to date without a manual refresh (CONN-08).
 *
 * Realtime only says "something changed"; the matching queries refetch through
 * the normal row rules. Realtime itself also applies those rules, so each person
 * only hears about their own requests and chats.
 */
export function useConnectionsRealtime(userId: string | undefined): void {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!userId) return;

    const refreshConnections = () => {
      queryClient.invalidateQueries({ queryKey: connectionsKeys.all });
      queryClient.invalidateQueries({ queryKey: chatsKeys.all });
    };

    // A fresh topic each time: supabase-js hands back an existing channel with the same
    // topic, and the old one may still be closing when the screen mounts again (for
    // example after returning from the camera). Adding listeners to that already
    // subscribed channel throws.
    const topic = `connections:${userId}:${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
    const channel = supabase
      .channel(topic)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'connection_requests' },
        refreshConnections,
      )
      .on('postgres_changes', { event: '*', schema: 'public', table: 'chats' }, () =>
        queryClient.invalidateQueries({ queryKey: chatsKeys.all }),
      )
      .subscribe((status) => {
        // After a reconnect (phone asleep, network change), catch up on anything missed.
        if (status === 'SUBSCRIBED') refreshConnections();
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [userId, queryClient]);
}
