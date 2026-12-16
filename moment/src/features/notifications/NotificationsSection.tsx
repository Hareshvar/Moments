import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { ActionRow, Divider, Row, Section } from '@/components/SettingsList';
import { Icon } from '@/components/ui';
import { usePalette } from '@/theme/use-scheme';

import { getPushState, resyncPush, turnOffPush, turnOnPush, type PushState } from './push';

const FOOTERS: Record<PushState | 'error', string> = {
  unsupported:
    'notifications work in the Moment web app on your Home Screen. open Moment in Safari, tap Share → Add to Home Screen, and turn them on there',
  'not-configured': 'notifications aren’t set up for this version of Moment yet',
  'needs-home-screen':
    'add Moment to your Home Screen first: tap Share, then Add to Home Screen. open it from there, sign in, and come back here',
  denied:
    'notifications are off. turn them on in iOS Settings → Notifications → Moment, then come back',
  off: 'get a ping when a new moment arrives. it never shows the photo or caption',
  on: 'you’ll get "New moment from @name". the photo and caption stay in the app',
  error: "couldn't change that. check your connection and try again",
};

/** Settings → Notifications (Implementation 7a, NOTI-01, NOTI-02). */
export function NotificationsSection() {
  const palette = usePalette();
  const [state, setState] = useState<PushState | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    getPushState()
      .then((s) => alive && setState(s))
      .catch(() => alive && setState('unsupported'));
    // File this browser under whoever is signed in now.
    void resyncPush().catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  if (state === null) return null;

  const run = (action: () => Promise<PushState>) => {
    setBusy(true);
    setFailed(false);
    action()
      .then(setState)
      .catch(() => setFailed(true))
      .finally(() => setBusy(false));
  };

  return (
    <Section
      title="Notifications"
      footer={failed ? FOOTERS.error : FOOTERS[state]}
      footerTone={failed ? 'error' : 'muted'}
    >
      {state === 'on' ? (
        <View>
          <Row label="notifications on">
            <Icon name="notifications-active" size={20} color={palette.success} />
          </Row>
          <Divider />
          <ActionRow
            label="Turn off notifications"
            icon="notifications-off"
            disabled={busy}
            onPress={() => run(turnOffPush)}
          />
        </View>
      ) : state === 'off' ? (
        <ActionRow
          label="Turn on notifications"
          icon="notifications-none"
          tone="primary"
          disabled={busy}
          // Straight from the tap, so iOS shows the permission prompt.
          onPress={() => run(turnOnPush)}
        />
      ) : (
        // Home Screen first, permission denied, Expo Go or not set up: explain, no button (NOTI-01).
        <Row label="notifications" tone="muted">
          <Icon name="notifications-off" size={20} color={palette.onSurfaceMuted} />
        </Row>
      )}
    </Section>
  );
}
