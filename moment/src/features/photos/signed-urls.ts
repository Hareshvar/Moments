import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';

import { supabase } from '@/lib/supabase';

export const PHOTO_BUCKET = 'photos';

/**
 * Photo addresses last 10 minutes, so a copied link stops working soon after (SEC-03).
 * They're cached a minute less than that, so the app never shows an expired one.
 */
const URL_SECONDS = 10 * 60;
const CACHE_MS = (URL_SECONDS - 60) * 1000;

/** Waits this long to gather the addresses a screen asks for, then signs them in one request. */
const BATCH_DELAY_MS = 16;

type Waiter = { resolve: (url: string) => void; reject: (error: unknown) => void };

let queue = new Map<string, Waiter[]>();
let timer: ReturnType<typeof setTimeout> | null = null;

async function flush(): Promise<void> {
  const batch = queue;
  queue = new Map();
  timer = null;

  const paths = [...batch.keys()];
  try {
    const { data, error } = await supabase.storage
      .from(PHOTO_BUCKET)
      .createSignedUrls(paths, URL_SECONDS);
    if (error) throw error;

    const byPath = new Map(data.map((d) => [d.path, d]));
    for (const [path, waiters] of batch) {
      const result = byPath.get(path);
      if (result?.signedUrl) {
        for (const w of waiters) w.resolve(result.signedUrl);
      } else {
        const failure = new Error(result?.error ?? 'photo not found');
        for (const w of waiters) w.reject(failure);
      }
    }
  } catch (error) {
    for (const waiters of batch.values()) for (const w of waiters) w.reject(error);
  }
}

/** A signed address for one photo path. Calls made close together share one request. */
export function signPhotoPath(path: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const waiters = queue.get(path) ?? [];
    waiters.push({ resolve, reject });
    queue.set(path, waiters);
    timer ??= setTimeout(flush, BATCH_DELAY_MS);
  });
}

export const signedUrlKey = (path: string) => ['signed-url', path] as const;

/**
 * The signed address for a photo path, or undefined while it loads.
 * `refresh` gets a new one, for when an image fails to load because its address
 * expired while the screen was open (CHAT-09).
 */
export function useSignedUrl(path: string | null | undefined) {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: signedUrlKey(path ?? ''),
    queryFn: () => signPhotoPath(path as string),
    enabled: !!path,
    staleTime: CACHE_MS,
    gcTime: URL_SECONDS * 1000,
    // Refetching on focus would swap addresses under images that are already showing.
    refetchOnWindowFocus: false,
  });

  const refresh = useCallback(() => {
    if (path) queryClient.invalidateQueries({ queryKey: signedUrlKey(path), exact: true });
  }, [path, queryClient]);

  return { url: query.data, isError: query.isError, isFetching: query.isFetching, refresh };
}
