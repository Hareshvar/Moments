import { useQueryClient } from '@tanstack/react-query';
import * as Clipboard from 'expo-clipboard';
import { router, type Href } from 'expo-router';
import { useState } from 'react';
import { TextInput, View } from 'react-native';

import { ActionRow, Divider, Row, Section } from '@/components/SettingsList';
import { Button, Icon, PressableScale, Text } from '@/components/ui';
import { useAuth } from '@/features/auth/AuthProvider';
import { chatTitle, useChats } from '@/features/chats/api';
import { confirmAsync } from '@/lib/confirm';
import { isNetworkError } from '@/lib/errors';
import { typography, resolveFontFamily } from '@/theme/tokens';
import { usePalette } from '@/theme/use-scheme';

import {
  buildWidgetScript,
  createWidgetToken,
  useHasWidgetToken,
  useRevokeWidgetToken,
  runningInExpoGo,
  useSetWidgetChat,
  widgetAppUrl,
  widgetKeys,
} from './api';

type CopyState =
  | { kind: 'idle' }
  | { kind: 'working' }
  | { kind: 'copied' }
  /** Clipboard refused (often on web): show the script to copy by hand (TOK-05). */
  | { kind: 'manual'; script: string }
  | { kind: 'error'; message: string };

/** Settings → Widget (Implementation 5.4). */
export function WidgetSection() {
  const { session, profile } = useAuth();
  const userId = session?.user.id;
  const palette = usePalette();
  const queryClient = useQueryClient();
  const chats = useChats(userId);
  const hasToken = useHasWidgetToken(!!userId);
  const revoke = useRevokeWidgetToken();
  const setChat = useSetWidgetChat(userId);
  const [copy, setCopy] = useState<CopyState>({ kind: 'idle' });

  const list = chats.data ?? [];
  const widgetChat = list.find((c) => c.id === profile?.widget_chat_id) ?? null;

  const copyScript = async () => {
    // A second copy resets the widget that's already set up (TOK-02).
    if (hasToken.data) {
      const ok = await confirmAsync({
        title: 'this resets your existing widget',
        message: "the widget you've already added stops working until you paste the new script",
        confirmLabel: 'Copy new script',
      });
      if (!ok) return;
    }
    setCopy({ kind: 'working' });
    try {
      const script = buildWidgetScript(await createWidgetToken());
      queryClient.setQueryData(widgetKeys.hasToken, true);
      let copied = false;
      try {
        copied = await Clipboard.setStringAsync(script);
      } catch {
        copied = false;
      }
      setCopy(copied ? { kind: 'copied' } : { kind: 'manual', script });
    } catch (error) {
      setCopy({
        kind: 'error',
        message: isNetworkError(error)
          ? "you're offline. try again in a moment"
          : "couldn't make the script. try again",
      });
    }
  };

  const reset = async () => {
    const ok = await confirmAsync({
      title: 'reset widget?',
      message: 'your widget shows "open Moment to set up again" until you copy a new script',
      confirmLabel: 'Reset',
      destructive: true,
    });
    if (!ok) return;
    revoke.mutate(undefined, {
      onSuccess: () => setCopy({ kind: 'idle' }),
    });
  };

  // From Expo Go, the widget's taps open Expo Go at the laptop's current address.
  const expoGo = runningInExpoGo();
  const tapsGoTo = expoGo
    ? `taps open Expo Go at ${widgetAppUrl()
        .replace(/^exp:\/\//, '')
        .replace(/\/--$/, '')} while the dev server runs. copy again if that address changes`
    : null;

  let footer = tapsGoTo ?? 'keep the script private: it shows your latest moments';
  let footerTone: 'muted' | 'error' | 'success' = 'muted';
  if (copy.kind === 'copied') {
    footer = expoGo
      ? 'copied ✓ paste it into your Moment script in Scriptable. taps open Expo Go'
      : 'copied ✓ now paste it into a new Scriptable script';
    footerTone = 'success';
  } else if (copy.kind === 'error') {
    footer = copy.message;
    footerTone = 'error';
  } else if (revoke.isError || setChat.isError) {
    footer = "couldn't save that. try again";
    footerTone = 'error';
  }

  return (
    <View className="gap-md">
      <Section
        title="Widget"
        footer={
          list.length > 1
            ? 'the chat your widget shows. its privacy setting applies there too'
            : undefined
        }
      >
        {list.length === 0 ? (
          <Row
            label={chats.isPending ? 'loading...' : 'connect with someone to use the widget'}
            tone="muted"
          />
        ) : list.length === 1 ? (
          <Row label="widget shows">
            <Text tone="muted" numberOfLines={1}>
              {chatTitle(list[0])}
            </Text>
          </Row>
        ) : (
          list.map((chat, i) => {
            const selected = chat.id === widgetChat?.id;
            const title = chatTitle(chat);
            return (
              <View key={chat.id}>
                {i > 0 ? <Divider /> : null}
                <PressableScale
                  scaleTo={0.99}
                  onPress={() => !selected && setChat.mutate(chat.id)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  accessibilityLabel={`Widget shows ${title}`}
                >
                  <Row label={title}>
                    {selected ? <Icon name="check" size={22} color={palette.primary} /> : null}
                  </Row>
                </PressableScale>
              </View>
            );
          })
        )}
      </Section>

      <Section footer={footer} footerTone={footerTone}>
        <ActionRow
          label={copy.kind === 'copied' ? 'copied ✓' : 'Copy widget script'}
          icon={copy.kind === 'copied' ? 'check' : 'content-copy'}
          tone="primary"
          disabled={copy.kind === 'working' || list.length === 0}
          onPress={() => void copyScript()}
        />
        <Divider />
        <ActionRow
          label="How to add the widget"
          onPress={() => router.push('/widget-setup' as Href)}
        />
        {hasToken.data ? (
          <>
            <Divider />
            <ActionRow
              label="Reset widget"
              tone="error"
              icon="restart-alt"
              disabled={revoke.isPending}
              onPress={() => void reset()}
            />
          </>
        ) : null}
      </Section>

      {copy.kind === 'manual' ? (
        <ManualCopy script={copy.script} onDone={() => setCopy({ kind: 'copied' })} />
      ) : null}
    </View>
  );
}

/** The script in a box to select by hand, with a second Copy tap that's allowed to work (TOK-05). */
function ManualCopy({ script, onDone }: { script: string; onDone: () => void }) {
  const palette = usePalette();
  const body = typography.footnote;
  const [failed, setFailed] = useState(false);

  return (
    <Section
      title="Your widget script"
      footer={
        failed
          ? 'select all the text above and copy it'
          : "your browser didn't let Moment copy it. tap Copy, or select it all and copy"
      }
      footerTone={failed ? 'error' : 'muted'}
    >
      <View className="gap-md p-lg">
        <TextInput
          value={script}
          // Read-only in practice: edits are ignored, but the text stays selectable.
          onChangeText={() => {}}
          multiline
          scrollEnabled
          selectTextOnFocus
          accessibilityLabel="Widget script"
          className="text-light-on-surface dark:text-dark-on-surface"
          style={[
            {
              height: 160,
              fontFamily: resolveFontFamily(body.family, 400),
              fontSize: 11,
              lineHeight: 15,
              textAlignVertical: 'top',
              borderRadius: 12,
              padding: 8,
              backgroundColor: palette.onSurfaceMuted + '14',
            },
            { outlineStyle: 'none' } as object,
          ]}
        />
        <Button
          label="Copy"
          icon="content-copy"
          size="md"
          fullWidth
          onPress={() => {
            Clipboard.setStringAsync(script)
              .then((ok) => (ok ? onDone() : setFailed(true)))
              .catch(() => setFailed(true));
          }}
        />
      </View>
    </Section>
  );
}
