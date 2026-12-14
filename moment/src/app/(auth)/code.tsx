import * as Haptics from 'expo-haptics';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Platform, Pressable, TextInput, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { Button, Glass, Screen, Text } from '@/components/ui';
import { sendCode, verifyCode } from '@/features/auth/api';
import { AuthHeader } from '@/features/auth/AuthHeader';
import {
  CODE_LIFETIME_MS,
  RESEND_WAIT_MS,
  SPAM_HINT_MS,
  codeSentAt,
  markCodeSent,
} from '@/features/auth/code-timer';
import { friendlyAuthError, type FriendlyAuthError } from '@/features/auth/errors';
import { resolveFontFamily, typography } from '@/theme/tokens';

const CODE_LENGTH = 6;

/** Stitch `welcome_sign_in` → `#step-code`. */
export default function CodeStep() {
  const { email } = useLocalSearchParams<{ email?: string }>();
  if (!email) return <Redirect href="/email" />;
  return <CodeForm email={email} />;
}

function CodeForm({ email }: { email: string }) {
  const inputRef = useRef<ComponentRef<typeof TextInput>>(null);
  const verifying = useRef(false);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [focused, setFocused] = useState(true);
  const [error, setError] = useState<FriendlyAuthError | null>(null);
  const [resending, setResending] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  // A code was sent just before this screen opened. Fall back to "now" if the app restarted.
  const [sentAt, setSentAt] = useState(() => codeSentAt(email) ?? Date.now());

  // One tick a second drives the resend countdown and the spam hint.
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const elapsed = now - sentAt;
  const resendIn = Math.max(0, Math.ceil((RESEND_WAIT_MS - elapsed) / 1000));
  const showSpamHint = elapsed >= SPAM_HINT_MS && !error;

  // Gentle shake for a wrong code (AUTH-05); none with Reduce Motion.
  const reduceMotion = useReducedMotion();
  const shakeX = useSharedValue(0);
  const shakeStyle = useAnimatedStyle(() => ({ transform: [{ translateX: shakeX.value }] }));
  function shake() {
    if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    if (reduceMotion) return;
    shakeX.set(
      withSequence(
        withTiming(-8, { duration: 50 }),
        withTiming(8, { duration: 70 }),
        withTiming(-6, { duration: 70 }),
        withTiming(6, { duration: 70 }),
        withTiming(0, { duration: 50 }),
      ),
    );
  }

  async function verify(token: string) {
    // One check at a time, whether from auto-check or a tap (AUTH-09).
    if (verifying.current || token.length !== CODE_LENGTH) return;
    verifying.current = true;
    setBusy(true);
    setError(null);
    try {
      await verifyCode(email, token);
      // Signed in. The auth gate moves on to the username or chats screen,
      // so keep the spinner showing until then.
    } catch (e) {
      const friendly = friendlyAuthError(e, Date.now() - sentAt, CODE_LIFETIME_MS);
      setError(friendly);
      if (friendly.kind === 'invalid') {
        shake();
        setCode('');
        inputRef.current?.focus();
      }
      verifying.current = false;
      setBusy(false);
    }
  }

  function onChange(text: string) {
    // Accepts a paste of the whole code, with or without spaces (AUTH-08).
    const digits = text.replace(/\D/g, '').slice(0, CODE_LENGTH);
    setCode(digits);
    if (error?.kind === 'invalid') setError(null);
    if (digits.length === CODE_LENGTH) verify(digits);
  }

  async function resend() {
    if (resending) return;
    setResending(true);
    setError(null);
    try {
      await sendCode(email);
      markCodeSent(email);
      setSentAt(Date.now());
      setNow(Date.now());
      setCode('');
      inputRef.current?.focus();
    } catch (e) {
      setError(friendlyAuthError(e));
    } finally {
      setResending(false);
    }
  }

  const title = typography['title-2'];

  return (
    <Screen keyboard className="justify-between pb-2xl pt-lg">
      <View className="gap-xl">
        <AuthHeader
          title="Check your email"
          backLabel="Back to email"
          onBack={() => router.replace({ pathname: '/email', params: { email } })}
          subtitle={
            <Text tone="muted">
              enter the 6-digit code sent to{' '}
              <Text tone="default" weight={600}>
                {email}
              </Text>{' '}
              <Text
                tone="primary"
                weight={600}
                accessibilityRole="link"
                accessibilityLabel="Change email"
                onPress={() => router.replace({ pathname: '/email', params: { email } })}
              >
                change
              </Text>
            </Text>
          }
        />

        <View className="gap-md">
          <Animated.View style={shakeStyle}>
            <Pressable
              onPress={() => inputRef.current?.focus()}
              accessible={false}
              className="relative flex-row gap-sm"
            >
              {Array.from({ length: CODE_LENGTH }, (_, i) => {
                const active = focused && !busy && i === Math.min(code.length, CODE_LENGTH - 1);
                return (
                  <Glass
                    key={i}
                    className={[
                      'h-14 flex-1 items-center justify-center rounded-md border-2',
                      active
                        ? 'border-light-primary dark:border-dark-primary'
                        : 'border-transparent',
                    ].join(' ')}
                  >
                    <Text variant="title-2" tabular importantForAccessibility="no">
                      {code[i] ?? ''}
                    </Text>
                  </Glass>
                );
              })}

              {/* One real input over the six boxes: paste and iOS code autofill fill all six. */}
              <TextInput
                ref={inputRef}
                value={code}
                onChangeText={onChange}
                onFocus={() => setFocused(true)}
                onBlur={() => setFocused(false)}
                maxLength={CODE_LENGTH + 2}
                keyboardType="number-pad"
                inputMode="numeric"
                textContentType="oneTimeCode"
                autoComplete="one-time-code"
                autoFocus
                editable={!busy}
                caretHidden
                selectionColor="transparent"
                accessibilityLabel="6-digit verification code"
                accessibilityHint={`${code.length} of 6 digits entered`}
                style={[
                  {
                    position: 'absolute',
                    top: 0,
                    right: 0,
                    bottom: 0,
                    left: 0,
                    opacity: 0.02,
                    color: 'transparent',
                    fontFamily: resolveFontFamily(title.family, title.fontWeight),
                    fontSize: title.fontSize,
                  },
                  // Hides the browser's focus outline; the active box shows focus instead.
                  { outlineStyle: 'none' } as object,
                ]}
              />
            </Pressable>
          </Animated.View>

          <View className="min-h-[44px] gap-xs" accessibilityLiveRegion="polite">
            {error ? (
              <Text variant="footnote" tone="error">
                {error.message}
                {error.kind === 'invalid' ? '. use the code from the newest email' : ''}
              </Text>
            ) : showSpamHint ? (
              <Text variant="footnote" tone="muted">
                no code yet? check spam, or resend
              </Text>
            ) : null}

            {error?.kind === 'expired' ? (
              <Button
                variant="text"
                label="send a new code"
                loading={resending}
                onPress={resend}
                className="self-start px-0"
              />
            ) : (
              <Button
                variant="text"
                label={resendIn > 0 ? `Resend code in ${resendIn}s` : 'Resend code'}
                disabled={resendIn > 0}
                loading={resending}
                onPress={resend}
                className="self-start px-0"
              />
            )}
          </View>
        </View>
      </View>

      <Button
        label="Verify & continue"
        fullWidth
        loading={busy}
        disabled={code.length !== CODE_LENGTH}
        onPress={() => verify(code)}
      />
    </Screen>
  );
}
