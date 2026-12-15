import { LinearGradient } from 'expo-linear-gradient';
import { useState } from 'react';
import { View } from 'react-native';

import { Button, Input, Text } from '@/components/ui';
import {
  TEXT_COUNT_FROM,
  TEXT_MAX,
  clampVisible,
  cleanOrNull,
  visibleLength,
} from '@/lib/text-limit';
import { colors } from '@/theme/tokens';
import { useScheme } from '@/theme/use-scheme';

type Props = {
  onSendText: (text: string) => void;
  onOpenCamera: () => void;
  bottomInset: number;
};

/**
 * Bottom bar from `chat_riya`: a pill "message..." field and a 44 pt gradient button
 * over a fade. The button opens the camera ("Send a moment"); once there's text, it
 * sends the text instead.
 */
export function Composer({ onSendText, onOpenCamera, bottomInset }: Props) {
  const scheme = useScheme();
  const [text, setText] = useState('');
  const clean = cleanOrNull(text);
  const count = visibleLength(text);
  const bg = colors[scheme].background;

  const send = () => {
    // Blank or spaces-only text never sends (CHAT-02).
    if (!clean) return;
    onSendText(clean);
    setText('');
  };

  return (
    <LinearGradient
      colors={[`${bg}00`, `${bg}E6`, bg]}
      locations={[0, 0.35, 1]}
      pointerEvents="box-none"
      style={{ paddingTop: 20, paddingBottom: bottomInset + 12 }}
      className="px-page-margin"
    >
      {count >= TEXT_COUNT_FROM ? (
        <Text
          variant="label-sm"
          tone={count >= TEXT_MAX ? 'error' : 'muted'}
          tabular
          className="pb-xs pr-[56px] text-right"
          accessibilityLiveRegion="polite"
        >
          {count}/{TEXT_MAX}
        </Text>
      ) : null}
      <View className="flex-row items-center gap-sm">
        <Input
          label="Message"
          placeholder="message..."
          value={text}
          // Typing stops at 1,000 (CHAT-03).
          onChangeText={(t) => setText(clampVisible(t, TEXT_MAX))}
          returnKeyType="send"
          submitBehavior="submit"
          onSubmitEditing={send}
          className="flex-1"
        />
        {clean ? (
          <Button
            variant="icon-gradient"
            icon="arrow-upward"
            iconSize={22}
            accessibilityLabel="Send message"
            onPress={send}
          />
        ) : (
          <Button
            variant="icon-gradient"
            icon="photo-camera"
            iconSize={22}
            accessibilityLabel="Send a moment"
            onPress={onOpenCamera}
          />
        )}
      </View>
    </LinearGradient>
  );
}
