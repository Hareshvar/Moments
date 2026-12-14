import * as Clipboard from 'expo-clipboard';
import { useEffect, useState } from 'react';
import { Platform, Share, View } from 'react-native';

import { Button, Text } from '@/components/ui';
import { isNetworkError } from '@/lib/errors';

import { createInvite, inviteUrl } from './api';

type Status = 'idle' | 'working' | 'copied' | 'error' | 'offline';

/**
 * "Share invite link": makes a new invite and opens the share sheet.
 * On the web it copies the link instead (Implementation 2.2).
 */
export function ShareInviteButton() {
  const [status, setStatus] = useState<Status>('idle');
  const [link, setLink] = useState<string | null>(null);

  // "link copied ✓" fades back to the button after a few seconds.
  useEffect(() => {
    if (status !== 'copied') return;
    const timer = setTimeout(() => setStatus('idle'), 4000);
    return () => clearTimeout(timer);
  }, [status]);

  async function share() {
    if (status === 'working') return;
    setStatus('working');
    try {
      const url = inviteUrl(await createInvite());
      setLink(url);
      if (Platform.OS === 'web') {
        await Clipboard.setStringAsync(url);
        setStatus('copied');
      } else {
        await Share.share({ message: `join me on Moment ♥ ${url}`, url });
        setStatus('idle');
      }
    } catch (e) {
      setStatus(isNetworkError(e) ? 'offline' : 'error');
    }
  }

  return (
    <View className="items-center gap-xs">
      <Button
        variant="text"
        label={status === 'copied' ? 'link copied ✓' : 'Share invite link'}
        loading={status === 'working'}
        onPress={share}
        accessibilityHint="Creates a link your person can open to connect with you"
      />
      {status === 'copied' && link ? (
        // If the copy didn't reach the clipboard, the link can still be selected by hand.
        <Text variant="footnote" tone="muted" selectable className="text-center">
          {link}
        </Text>
      ) : null}
      {status === 'error' || status === 'offline' ? (
        <Text variant="footnote" tone="error" accessibilityLiveRegion="polite">
          {status === 'offline'
            ? "you're offline. try again in a moment"
            : "couldn't make a link. try again"}
        </Text>
      ) : null}
      <Text variant="footnote" tone="muted" className="max-w-[300px] text-center">
        links work once and last 7 days
      </Text>
    </View>
  );
}
