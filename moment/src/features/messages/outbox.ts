import type { QueryClient } from '@tanstack/react-query';
import { useSyncExternalStore } from 'react';
import { AppState, Platform } from 'react-native';

import { chatsKeys } from '@/features/chats/api';
import { notifyNewMessage } from '@/features/notifications/push';
import { PHOTO_BUCKET } from '@/features/photos/signed-urls';
import { isNetworkError } from '@/lib/errors';
import type { ProcessedPhoto } from '@/lib/images';
import { supabase } from '@/lib/supabase';

import { insertMessage, photoPaths, upsertMessageInCache, type NewMessage } from './api';

/**
 * - `sending`: uploading or saving
 * - `waiting`: offline; tries again by itself while the app is open (SEND-02)
 * - `failed`: something else went wrong; the person taps Retry (SEND-03)
 */
export type OutboxStatus = 'sending' | 'waiting' | 'failed';

type ImageName = 'full' | 'thumb' | 'blur';

export type OutboxItem = {
  id: string;
  chatId: string;
  senderId: string;
  kind: 'photo' | 'text';
  body: string | null;
  replyTo: string | null;
  /** Local time it was queued; pending items always sit at the newest end. */
  queuedAt: string;
  status: OutboxStatus;
  /** 0 to 1, for the ring on the photo (SEND-07). */
  progress: number;
  /** Short reason shown under a failed send. */
  error: string | null;
  /** Local copy of the photo to show while it sends. */
  localUri: string | null;
};

type InternalItem = OutboxItem & {
  images: ProcessedPhoto | null;
  /** Finished uploads are skipped on retry (SEND-04). */
  uploaded: Set<ImageName>;
  /** When the camera opened, for `send_ms`. */
  cameraOpenedAt: number | null;
  cancelled: boolean;
  attempts: number;
};

/**
 * Pending sends, kept in memory only (Architecture 2, SEND-05): closing the app
 * mid-send loses that photo. Screens read it through `useOutbox`.
 */
const items = new Map<string, InternalItem>();
const running = new Set<string>();
const retryTimers = new Map<string, ReturnType<typeof setTimeout>>();
const listeners = new Set<() => void>();
let snapshot: OutboxItem[] = [];
let queryClient: QueryClient | null = null;

/** Local photos by message id, so a photo you just sent doesn't reload from the server. */
const localImages = new Map<string, string>();

function publish(): void {
  snapshot = [...items.values()]
    .filter((i) => !i.cancelled)
    .map((i) => ({
      id: i.id,
      chatId: i.chatId,
      senderId: i.senderId,
      kind: i.kind,
      body: i.body,
      replyTo: i.replyTo,
      queuedAt: i.queuedAt,
      status: i.status,
      progress: i.progress,
      error: i.error,
      localUri: i.localUri,
    }));
  for (const listener of listeners) listener();
}

function update(id: string, patch: Partial<InternalItem>): void {
  const item = items.get(id);
  if (!item) return;
  items.set(id, { ...item, ...patch });
  publish();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Called once from the root layout, so finished sends can go straight into the chat. */
export function bindOutbox(client: QueryClient): void {
  queryClient = client;
}

/** Pending items for one chat, oldest first. */
export function useOutbox(chatId: string | undefined): OutboxItem[] {
  const all = useSyncExternalStore(
    subscribe,
    () => snapshot,
    () => snapshot,
  );
  return chatId ? all.filter((i) => i.chatId === chatId) : [];
}

export function localImageFor(messageId: string): string | null {
  return localImages.get(messageId) ?? null;
}

/** True while anything is still on its way (AUTH-15). */
export function hasPendingSends(): boolean {
  return [...items.values()].some((i) => !i.cancelled && i.status !== 'failed');
}

/** Forgets everything, on sign out. */
export function clearOutbox(): void {
  for (const timer of retryTimers.values()) clearTimeout(timer);
  retryTimers.clear();
  for (const item of items.values()) item.cancelled = true;
  items.clear();
  localImages.clear();
  publish();
}

// ---------------------------------------------------------------------------
// Queueing
// ---------------------------------------------------------------------------

export function queuePhoto(input: {
  id: string;
  chatId: string;
  senderId: string;
  caption: string | null;
  replyTo: string | null;
  images: ProcessedPhoto;
  cameraOpenedAt: number;
}): void {
  localImages.set(input.id, input.images.full.uri);
  items.set(input.id, {
    id: input.id,
    chatId: input.chatId,
    senderId: input.senderId,
    kind: 'photo',
    body: input.caption,
    replyTo: input.replyTo,
    queuedAt: new Date().toISOString(),
    status: 'sending',
    progress: 0,
    error: null,
    localUri: input.images.full.uri,
    images: input.images,
    uploaded: new Set(),
    cameraOpenedAt: input.cameraOpenedAt,
    cancelled: false,
    attempts: 0,
  });
  publish();
  void run(input.id);
}

export function queueText(input: {
  id: string;
  chatId: string;
  senderId: string;
  text: string;
}): void {
  items.set(input.id, {
    id: input.id,
    chatId: input.chatId,
    senderId: input.senderId,
    kind: 'text',
    body: input.text,
    replyTo: null,
    queuedAt: new Date().toISOString(),
    status: 'sending',
    progress: 0,
    error: null,
    localUri: null,
    images: null,
    uploaded: new Set(),
    cameraOpenedAt: null,
    cancelled: false,
    attempts: 0,
  });
  publish();
  void run(input.id);
}

/** Tries a failed or waiting send again, with the same id (SEND-03). */
export function retry(id: string): void {
  const timer = retryTimers.get(id);
  if (timer) clearTimeout(timer);
  retryTimers.delete(id);
  const item = items.get(id);
  if (!item || item.cancelled) return;
  update(id, { status: 'sending', error: null });
  void run(id);
}

/**
 * Stops a send and saves nothing (DEL-07). Files already uploaded are removed. If the
 * message was saved at the same moment, `run` deletes it again.
 */
export function cancel(id: string): void {
  const item = items.get(id);
  if (!item) return;
  item.cancelled = true;
  const timer = retryTimers.get(id);
  if (timer) clearTimeout(timer);
  retryTimers.delete(id);
  publish();
  if (!running.has(id)) void cleanUpCancelled(item);
}

async function cleanUpCancelled(item: InternalItem): Promise<void> {
  items.delete(item.id);
  localImages.delete(item.id);
  publish();
  if (item.kind === 'photo' && item.uploaded.size > 0) {
    const paths = photoPaths(item.chatId, item.id);
    await supabase.storage
      .from(PHOTO_BUCKET)
      .remove([...item.uploaded].map((name) => paths[name]))
      .catch(() => {});
  }
}

// ---------------------------------------------------------------------------
// Sending (Architecture 7.2)
// ---------------------------------------------------------------------------

function describeError(error: unknown): string {
  const message =
    error && typeof error === 'object' && 'message' in error
      ? String((error as { message: unknown }).message)
      : '';
  // Supabase storage reports a full project or an over-size upload this way (SEND-13).
  if (/exceeded|quota|too large|payload/i.test(message)) return 'Moment is out of space';
  return "couldn't send";
}

/** 3 s, 6 s, 12 s, then every 30 s, while the app stays open. */
function scheduleRetry(id: string, attempts: number): void {
  const delay = Math.min(3000 * 2 ** Math.max(0, attempts - 1), 30_000);
  const existing = retryTimers.get(id);
  if (existing) clearTimeout(existing);
  retryTimers.set(
    id,
    setTimeout(() => {
      retryTimers.delete(id);
      const item = items.get(id);
      if (item && !item.cancelled && item.status === 'waiting') void run(id);
    }, delay),
  );
}

/** Tries every waiting send now, e.g. when the connection or the app comes back (SEND-06). */
export function retryWaiting(): void {
  for (const item of items.values()) {
    if (!item.cancelled && item.status === 'waiting') retry(item.id);
  }
}

async function uploadImages(item: InternalItem): Promise<void> {
  if (!item.images) throw new Error('photo missing');
  const paths = photoPaths(item.chatId, item.id);
  const names: ImageName[] = ['full', 'thumb', 'blur'];
  const steps = names.length + 1; // three uploads, then saving the row

  await Promise.all(
    names
      .filter((name) => !item.uploaded.has(name))
      .map(async (name) => {
        const { error } = await supabase.storage
          .from(PHOTO_BUCKET)
          .upload(paths[name], item.images![name].data, {
            contentType: 'image/jpeg',
            // A retry overwrites the same file instead of failing on it (SEND-03).
            upsert: true,
            cacheControl: '31536000',
          });
        if (error) throw error;
        item.uploaded.add(name);
        update(item.id, { progress: item.uploaded.size / steps });
      }),
  );
}

async function run(id: string): Promise<void> {
  if (running.has(id)) return;
  const item = items.get(id);
  if (!item || item.cancelled) return;
  running.add(id);
  item.attempts += 1;
  update(id, { status: 'sending', error: null });

  try {
    if (item.kind === 'photo') await uploadImages(items.get(id) ?? item);

    const current = items.get(id) ?? item;
    if (current.cancelled) {
      await cleanUpCancelled(current);
      return;
    }

    const draft: NewMessage = {
      id: current.id,
      chatId: current.chatId,
      senderId: current.senderId,
      kind: current.kind,
      body: current.body,
      replyTo: current.replyTo,
      sendMs: current.cameraOpenedAt === null ? null : Date.now() - current.cameraOpenedAt,
    };
    const saved = await insertMessage(draft);

    if ((items.get(id) ?? current).cancelled) {
      // Delete tapped while the row was being saved: take it back out (DEL-07).
      await supabase.rpc('delete_message', { message_id: id });
      await cleanUpCancelled(current);
      return;
    }

    // Tell everyone else in the chat (web push, Phase 7a). Never blocks the send.
    notifyNewMessage(saved.id);

    if (queryClient) {
      upsertMessageInCache(queryClient, saved);
      queryClient.invalidateQueries({ queryKey: chatsKeys.all });
    }
    items.delete(id);
    publish();
  } catch (error) {
    const latest = items.get(id);
    if (!latest || latest.cancelled) {
      if (latest) await cleanUpCancelled(latest);
      return;
    }
    // The original was deleted before this reply was saved: send it as a plain photo (REP-02).
    const message =
      error && typeof error === 'object' && 'message' in error
        ? String((error as { message: unknown }).message)
        : '';
    if (latest.replyTo && message.includes('reply_not_in_chat')) {
      update(id, { replyTo: null });
      setTimeout(() => void run(id), 0);
      return;
    }
    if (isNetworkError(error)) {
      update(id, { status: 'waiting', error: null });
      scheduleRetry(id, latest.attempts);
    } else {
      update(id, { status: 'failed', error: describeError(error) });
    }
  } finally {
    running.delete(id);
  }
}

// Back online, or back in the app: send what's waiting straight away (SEND-02, SEND-06).
if (Platform.OS === 'web') {
  if (typeof window !== 'undefined') window.addEventListener('online', retryWaiting);
} else {
  AppState.addEventListener('change', (state) => {
    if (state === 'active') retryWaiting();
  });
}
