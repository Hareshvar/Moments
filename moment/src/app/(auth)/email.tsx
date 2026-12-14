import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Button, Input, Screen, Text } from '@/components/ui';
import { sendCode } from '@/features/auth/api';
import { AuthHeader } from '@/features/auth/AuthHeader';
import { markCodeSent } from '@/features/auth/code-timer';
import { isValidEmail, normalizeEmail } from '@/features/auth/email';
import { friendlyAuthError } from '@/features/auth/errors';

/** Stitch `welcome_sign_in` → `#step-email`. */
export default function EmailStep() {
  const params = useLocalSearchParams<{ email?: string }>();
  const [email, setEmail] = useState(params.email ?? '');
  const [touched, setTouched] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const normalized = normalizeEmail(email);
  const valid = isValidEmail(normalized);
  const showFormatHint = touched && normalized.length > 0 && !valid;

  async function submit() {
    if (!valid || sending) return;
    setSending(true);
    setError(null);
    try {
      await sendCode(normalized);
      markCodeSent(normalized);
      router.push({ pathname: '/code', params: { email: normalized } });
    } catch (e) {
      setError(friendlyAuthError(e).message);
    } finally {
      setSending(false);
    }
  }

  return (
    <Screen keyboard className="justify-between pb-2xl pt-lg">
      <View className="gap-xl">
        <AuthHeader
          title="Sign in"
          subtitle="we'll send a 6-digit code to your inbox"
          backLabel="Back to welcome"
          onBack={() => (router.canGoBack() ? router.back() : router.replace('/welcome'))}
        />

        <View className="gap-sm">
          <Input
            label="Email address"
            icon="mail-outline"
            size="lg"
            value={email}
            onChangeText={(text) => {
              setEmail(text);
              setError(null);
            }}
            onBlur={() => setTouched(true)}
            onSubmitEditing={submit}
            placeholder="you@example.com"
            keyboardType="email-address"
            inputMode="email"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            textContentType="emailAddress"
            returnKeyType="send"
            autoFocus={!params.email}
            editable={!sending}
          />
          {showFormatHint || error ? (
            <Text
              variant="footnote"
              tone={error ? 'error' : 'muted'}
              className="px-lg"
              accessibilityLiveRegion="polite"
            >
              {error ?? "that email doesn't look right"}
            </Text>
          ) : null}
        </View>
      </View>

      <Button label="Send code" fullWidth loading={sending} disabled={!valid} onPress={submit} />
    </Screen>
  );
}
