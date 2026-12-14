import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { chatsKeys } from '@/features/chats/api';
import { supabase } from '@/lib/supabase';

/** Someone shown in search, requests or an invite. */
export type Person = {
  id: string;
  username: string;
  displayName: string | null;
  avatarPath: string | null;
};

/** What the search screen shows next to a person (see `find_user` in the migration). */
export type Relation = 'self' | 'connected' | 'requested' | 'incoming' | 'none';

export type SearchResult = Person & {
  relation: Relation;
  /** Set when `relation` is `connected`. */
  chatId: string | null;
  /** Set when `relation` is `incoming`. */
  requestId: string | null;
};

export type IncomingRequest = {
  id: string;
  createdAt: string;
  from: Person;
};

export type InviteStatus = 'valid' | 'own' | 'connected' | 'expired';

export type InvitePreview = {
  status: InviteStatus;
  inviter: Person | null;
  chatId: string | null;
};

export const connectionsKeys = {
  all: ['connections'] as const,
  incoming: ['connections', 'incoming'] as const,
  search: (name: string) => ['connections', 'search', name] as const,
  invite: (code: string) => ['connections', 'invite', code] as const,
};

/** The name to show: display name if set, else the username. */
export function personName(p: Pick<Person, 'username' | 'displayName'>): string {
  return p.displayName?.trim() || p.username;
}

// ---------------------------------------------------------------------------
// Requests to Supabase
// ---------------------------------------------------------------------------

/** Exact username search. Null for "no one with that username", hidden or missing alike. */
export async function findUser(name: string): Promise<SearchResult | null> {
  const { data, error } = await supabase.rpc('find_user', { name });
  if (error) throw error;
  const row = data[0];
  if (!row) return null;
  return {
    id: row.id,
    username: row.username,
    displayName: row.display_name ?? null,
    avatarPath: row.avatar_path ?? null,
    relation: row.relation as Relation,
    chatId: row.chat_id ?? null,
    requestId: row.request_id ?? null,
  };
}

export type SendRequestResult = {
  relation: 'requested' | 'connected' | 'self' | 'not_found';
  chatId: string | null;
};

/** Sends a request. Tapping twice is harmless (CONN-05); a mutual request connects (CONN-06). */
export async function sendRequest(name: string): Promise<SendRequestResult> {
  const { data, error } = await supabase.rpc('send_request', { name });
  if (error) throw error;
  const row = data[0];
  return {
    relation: (row?.relation ?? 'requested') as SendRequestResult['relation'],
    chatId: row?.chat_id ?? null,
  };
}

/** Accepts (returns the chat id) or declines (returns null). */
export async function respondToRequest(requestId: string, accept: boolean): Promise<string | null> {
  const { data, error } = await supabase.rpc('respond_to_request', {
    request_id: requestId,
    accept,
  });
  if (error) throw error;
  return data ?? null;
}

/** Pending requests sent to you, newest first. */
export async function listIncomingRequests(userId: string): Promise<IncomingRequest[]> {
  const { data, error } = await supabase
    .from('connection_requests')
    .select(
      'id, created_at, from:profiles!connection_requests_from_user_fkey(id, username, display_name, avatar_path)',
    )
    .eq('to_user', userId)
    .eq('status', 'pending')
    .order('created_at', { ascending: false });
  if (error) throw error;

  return data.flatMap((r) =>
    r.from
      ? [
          {
            id: r.id,
            createdAt: r.created_at,
            from: {
              id: r.from.id,
              username: r.from.username,
              displayName: r.from.display_name,
              avatarPath: r.from.avatar_path,
            },
          },
        ]
      : [],
  );
}

/** A new invite code, valid for 7 days. */
export async function createInvite(): Promise<string> {
  const { data, error } = await supabase.rpc('create_invite');
  if (error) throw error;
  return data;
}

/** The address to share. Uses the Vercel address, so it opens in Safari. */
export function inviteUrl(code: string): string {
  const base = (process.env.EXPO_PUBLIC_APP_URL ?? '').replace(/\/+$/, '');
  return `${base}/invite/${code}`;
}

export async function getInvitePreview(code: string): Promise<InvitePreview> {
  const { data, error } = await supabase.rpc('invite_preview', { code });
  if (error) throw error;
  const row = data[0];
  if (!row) return { status: 'expired', inviter: null, chatId: null };
  return {
    status: row.status as InviteStatus,
    inviter: row.user_id
      ? {
          id: row.user_id,
          username: row.username,
          displayName: row.display_name ?? null,
          avatarPath: row.avatar_path ?? null,
        }
      : null,
    chatId: row.chat_id ?? null,
  };
}

/** Connects you with the inviter and returns the chat id. Throws `invite_expired` or `own_invite`. */
export async function redeemInvite(code: string): Promise<string> {
  const { data, error } = await supabase.rpc('redeem_invite', { code });
  if (error) throw error;
  return data;
}

// ---------------------------------------------------------------------------
// Hooks for screens
// ---------------------------------------------------------------------------

export function useIncomingRequests(userId: string | undefined) {
  return useQuery({
    queryKey: connectionsKeys.incoming,
    queryFn: () => listIncomingRequests(userId as string),
    enabled: !!userId,
  });
}

/** Runs the search for a complete username. Pass null to skip. */
export function useFindUser(name: string | null) {
  return useQuery({
    queryKey: connectionsKeys.search(name ?? ''),
    queryFn: () => findUser(name as string),
    enabled: !!name,
    staleTime: 10_000,
  });
}

export function useSendRequest() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: sendRequest,
    // Show "Requested" straight away (CONN-05).
    onMutate: (name) => {
      queryClient.setQueryData<SearchResult | null>(connectionsKeys.search(name), (old) =>
        old && old.relation === 'none' ? { ...old, relation: 'requested' } : old,
      );
    },
    onSettled: (result, _error, name) => {
      if (result?.relation === 'connected') {
        queryClient.invalidateQueries({ queryKey: chatsKeys.all });
      }
      queryClient.invalidateQueries({ queryKey: connectionsKeys.search(name) });
    },
  });
}

export function useRespondToRequest() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ requestId, accept }: { requestId: string; accept: boolean }) =>
      respondToRequest(requestId, accept),
    onSuccess: (_chatId, { requestId }) => {
      // Drop the row now; the refetch below confirms it.
      queryClient.setQueryData<IncomingRequest[]>(connectionsKeys.incoming, (old) =>
        old?.filter((r) => r.id !== requestId),
      );
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: connectionsKeys.all });
      queryClient.invalidateQueries({ queryKey: chatsKeys.all });
    },
  });
}

export function useInvitePreview(code: string | undefined) {
  return useQuery({
    queryKey: connectionsKeys.invite(code ?? ''),
    queryFn: () => getInvitePreview(code as string),
    enabled: !!code,
    staleTime: 0,
  });
}

export function useRedeemInvite() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: redeemInvite,
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: connectionsKeys.all });
      queryClient.invalidateQueries({ queryKey: chatsKeys.all });
    },
  });
}
