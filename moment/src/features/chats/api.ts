import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import type { Person } from '@/features/connections/api';
import { supabase } from '@/lib/supabase';

export type ChatSummary = {
  id: string;
  type: 'direct' | 'group';
  /** Group name, or null for a direct chat. */
  name: string | null;
  /** Everyone in the chat except you. */
  others: ChatMember[];
  lastActivityAt: string;
  createdAt: string;
  /** Your own privacy mode for this chat (Architecture 2: per person, per chat). */
  myPrivacy: boolean;
  /** Your own reply layout. Side by side unlocks in Phase 7. */
  myReplyLayout: 'single' | 'side_by_side';
};

export type ChatMember = Person & {
  /** For "active 2m ago" in the chat header. */
  lastActiveAt: string | null;
};

/** The newest message in a chat, for its row in the chats list. */
export type ChatPreview = {
  chatId: string;
  kind: 'photo' | 'text';
  /** Caption or text; null for a photo without a caption or a deleted message. */
  text: string | null;
  thumbPath: string | null;
  senderId: string;
  deleted: boolean;
  createdAt: string;
};

export const chatsKeys = {
  all: ['chats'] as const,
  list: ['chats', 'list'] as const,
  previews: ['chats', 'previews'] as const,
  unseen: ['chats', 'unseen'] as const,
  one: (chatId: string) => ['chats', 'one', chatId] as const,
};

const CHAT_COLUMNS =
  'id, type, name, last_activity_at, created_at, chat_members(user_id, privacy_mode, reply_layout, profile:profiles(id, username, display_name, avatar_path, last_active_at))';

type ChatRow = {
  id: string;
  type: string;
  name: string | null;
  last_activity_at: string;
  created_at: string;
  chat_members: {
    user_id: string;
    privacy_mode: boolean;
    reply_layout: string;
    profile: {
      id: string;
      username: string;
      display_name: string | null;
      avatar_path: string | null;
      last_active_at: string | null;
    } | null;
  }[];
};

function toSummary(row: ChatRow, myId: string): ChatSummary {
  const me = row.chat_members.find((m) => m.user_id === myId);
  return {
    myPrivacy: me?.privacy_mode ?? false,
    myReplyLayout: me?.reply_layout === 'side_by_side' ? 'side_by_side' : 'single',
    id: row.id,
    type: row.type === 'group' ? 'group' : 'direct',
    name: row.name,
    others: row.chat_members
      .filter((m) => m.user_id !== myId && m.profile)
      .map((m) => ({
        id: m.profile!.id,
        username: m.profile!.username,
        displayName: m.profile!.display_name,
        avatarPath: m.profile!.avatar_path,
        lastActiveAt: m.profile!.last_active_at,
      })),
    lastActivityAt: row.last_activity_at,
    createdAt: row.created_at,
  };
}

/** The name shown for a chat: the group's name, or the other person's name. */
export function chatTitle(chat: ChatSummary): string {
  if (chat.type === 'group' && chat.name) return chat.name;
  const other = chat.others[0];
  if (!other) return 'just you';
  return other.displayName?.trim() || other.username;
}

/** Your chats, newest activity first. Row rules return only chats you belong to. */
export async function listChats(myId: string): Promise<ChatSummary[]> {
  const { data, error } = await supabase
    .from('chats')
    .select(CHAT_COLUMNS)
    .order('last_activity_at', { ascending: false })
    .order('id', { ascending: false });
  if (error) throw error;
  return (data as ChatRow[]).map((row) => toSummary(row, myId));
}

/** One chat, or null if it doesn't exist or you aren't in it. */
export async function getChat(chatId: string, myId: string): Promise<ChatSummary | null> {
  const { data, error } = await supabase
    .from('chats')
    .select(CHAT_COLUMNS)
    .eq('id', chatId)
    .maybeSingle();
  if (error) throw error;
  return data ? toSummary(data as ChatRow, myId) : null;
}

/**
 * The newest message in each of your chats, by chat id. A plain object, not a Map, so
 * it survives being saved for offline use (Phase 6 saves the cache as JSON).
 */
export async function listChatPreviews(): Promise<Record<string, ChatPreview>> {
  const { data, error } = await supabase.rpc('chat_previews');
  if (error) throw error;
  const out: Record<string, ChatPreview> = {};
  for (const row of data) {
    out[row.chat_id] = {
      chatId: row.chat_id,
      kind: row.kind === 'text' ? 'text' : 'photo',
      text: row.deleted ? null : (row.body ?? null),
      thumbPath: row.deleted ? null : (row.thumb_path ?? null),
      senderId: row.sender_id,
      deleted: row.deleted,
      createdAt: row.created_at,
    };
  }
  return out;
}

export function useChatPreviews(myId: string | undefined) {
  return useQuery({
    queryKey: chatsKeys.previews,
    queryFn: listChatPreviews,
    enabled: !!myId,
  });
}

export function useChats(myId: string | undefined) {
  return useQuery({
    queryKey: chatsKeys.list,
    queryFn: () => listChats(myId as string),
    enabled: !!myId,
  });
}

export function useChat(chatId: string | undefined, myId: string | undefined) {
  return useQuery({
    queryKey: chatsKeys.one(chatId ?? ''),
    queryFn: () => getChat(chatId as string, myId as string),
    enabled: !!chatId && !!myId,
  });
}

/**
 * The chat the camera and viewer use when none is asked for: the one asked for, else
 * the widget's chat, else the most recent (CAM-15, VIEW-04). Null with no chats.
 */
export function pickDefaultChat(
  chats: ChatSummary[] | undefined,
  requested: string | undefined,
  widgetChatId: string | null,
): ChatSummary | null {
  if (!chats || chats.length === 0) return null;
  return (
    chats.find((c) => c.id === requested) ??
    chats.find((c) => c.id === widgetChatId) ??
    chats[0] ??
    null
  );
}

/** Unseen photos from others, by chat id, for the unread dot. A plain object, as above. */
export async function listUnseenCounts(): Promise<Record<string, number>> {
  const { data, error } = await supabase.rpc('unseen_counts');
  if (error) throw error;
  return Object.fromEntries(data.map((row) => [row.chat_id, row.unseen]));
}

export function useUnseenCounts(myId: string | undefined) {
  return useQuery({
    queryKey: chatsKeys.unseen,
    queryFn: listUnseenCounts,
    enabled: !!myId,
  });
}

/** Turns your own privacy mode for one chat on or off. Never touches anyone else's (PRIV-06). */
export async function setChatPrivacy(chatId: string, myId: string, on: boolean): Promise<void> {
  const { error } = await supabase
    .from('chat_members')
    .update({ privacy_mode: on })
    .eq('chat_id', chatId)
    .eq('user_id', myId);
  if (error) throw error;
}

export function useSetChatPrivacy(myId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ chatId, on }: { chatId: string; on: boolean }) =>
      setChatPrivacy(chatId, myId as string, on),
    // Covers or uncovers photos straight away (PRIV-04, PRIV-05).
    onMutate: ({ chatId, on }) => {
      const patch = (c: ChatSummary) => (c.id === chatId ? { ...c, myPrivacy: on } : c);
      queryClient.setQueryData<ChatSummary[]>(chatsKeys.list, (old) => old?.map(patch));
      queryClient.setQueryData<ChatSummary | null>(chatsKeys.one(chatId), (old) =>
        old ? patch(old) : old,
      );
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: chatsKeys.all }),
  });
}

// ---------------------------------------------------------------------------
// Groups (Implementation 7c)
// ---------------------------------------------------------------------------

/** 3–6 people including you, so 2–5 others (GRP-01). */
export const GROUP_MIN_OTHERS = 2;
export const GROUP_MAX_OTHERS = 5;
/** Group names are 1–30 characters (GRP-02). */
export const GROUP_NAME_MAX = 30;

/** Your connections: everyone you have a direct chat with, most recent first. */
export function connectionsFrom(chats: ChatSummary[] | undefined): ChatMember[] {
  return (chats ?? []).flatMap((c) => (c.type === 'direct' && c.others[0] ? [c.others[0]] : []));
}

export async function createGroup(name: string, memberIds: string[]): Promise<string> {
  const { data, error } = await supabase.rpc('create_group', { name, member_ids: memberIds });
  if (error) throw error;
  return data;
}

export async function leaveGroup(chatId: string): Promise<void> {
  const { error } = await supabase.rpc('leave_group', { chat_id: chatId });
  if (error) throw error;
}

export function useCreateGroup() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ name, memberIds }: { name: string; memberIds: string[] }) =>
      createGroup(name, memberIds),
    onSettled: () => queryClient.invalidateQueries({ queryKey: chatsKeys.all }),
  });
}

export function useLeaveGroup() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: leaveGroup,
    onSuccess: (_r, chatId) => {
      queryClient.setQueryData<ChatSummary[]>(chatsKeys.list, (old) =>
        old?.filter((c) => c.id !== chatId),
      );
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: chatsKeys.all });
      // The widget may have moved to another chat.
      queryClient.invalidateQueries({ queryKey: ['profile'] });
    },
  });
}

// ---------------------------------------------------------------------------
// Reply layout (Implementation 7b)
// ---------------------------------------------------------------------------

export type ReplyLayout = ChatSummary['myReplyLayout'];

/** How replies show in this chat, for you only. Never changes anyone else's (PAIR-05). */
export async function setReplyLayout(chatId: string, myId: string, layout: ReplyLayout) {
  const { error } = await supabase
    .from('chat_members')
    .update({ reply_layout: layout })
    .eq('chat_id', chatId)
    .eq('user_id', myId);
  if (error) throw error;
}

export function useSetReplyLayout(myId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ chatId, layout }: { chatId: string; layout: ReplyLayout }) =>
      setReplyLayout(chatId, myId as string, layout),
    onMutate: ({ chatId, layout }) => {
      const patch = (c: ChatSummary) => (c.id === chatId ? { ...c, myReplyLayout: layout } : c);
      queryClient.setQueryData<ChatSummary[]>(chatsKeys.list, (old) => old?.map(patch));
      queryClient.setQueryData<ChatSummary | null>(chatsKeys.one(chatId), (old) =>
        old ? patch(old) : old,
      );
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: chatsKeys.all }),
  });
}
