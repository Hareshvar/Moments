import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { View } from 'react-native';

import { Avatar, Button, Input, Screen, Text } from '@/components/ui';
import {
  UsernameInvalidError,
  UsernameTakenError,
  createProfile,
  isUsernameAvailable,
  signOut,
} from '@/features/auth/api';
import { AuthHeader } from '@/features/auth/AuthHeader';
import { profileQueryKey, useAuth } from '@/features/auth/AuthProvider';
import { friendlyAuthError } from '@/features/auth/errors';
import { isReservedUsername, sanitizeUsername, usernameProblem } from '@/features/auth/username';

/** Live check waits this long after typing stops (USER-08). */
const CHECK_DELAY_MS = 400;

type Availability =
  | { status: 'idle' }
  | { status: 'checking'; name: string }
  | { status: 'available'; name: string }
  | { status: 'taken'; name: string; justTaken?: boolean }
  | { status: 'failed'; name: string };

/** No Stitch screen yet: built from `Moment_Design.md` 5.2 with the UI kit. */
export default function UsernameStep() {
  const { session } = useAuth();
  const queryClient = useQueryClient();

  const [name, setName] = useState('');
  const [showCharsHint, setShowCharsHint] = useState(false);
  /** Answer to the most recent server check, tagged with the name it was for. */
  const [checked, setChecked] = useState<Exclude<
    Availability,
    { status: 'idle' | 'checking' }
  > | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const checkId = useRef(0);

  const problem = usernameProblem(name);
  const formatOk = name.length > 0 && !problem;
  const reserved = formatOk && isReservedUsername(name);

  // What to show right now. An answer for an older name counts as "checking" (USER-08).
  let availability: Availability;
  if (!formatOk) availability = { status: 'idle' };
  else if (reserved) availability = { status: 'taken', name };
  else if (checked && checked.name === name) availability = checked;
  else availability = { status: 'checking', name };

  // Debounced server check. Later checks win; late answers are ignored.
  useEffect(() => {
    const id = ++checkId.current;
    if (!formatOk || reserved) return;
    const timer = setTimeout(async () => {
      try {
        const free = await isUsernameAvailable(name);
        if (id === checkId.current) setChecked({ status: free ? 'available' : 'taken', name });
      } catch {
        if (id === checkId.current) setChecked({ status: 'failed', name });
      }
    }, CHECK_DELAY_MS);
    return () => clearTimeout(timer);
  }, [name, formatOk, reserved]);

  function onChange(text: string) {
    const { value, removedInvalid } = sanitizeUsername(text);
    setName(value);
    setShowCharsHint(removedInvalid);
    setSaveError(null);
  }

  // Continue works once the name is known to be free, or if the check couldn't run:
  // the database decides in that case (USER-09).
  const canContinue =
    formatOk &&
    !saving &&
    (availability.status === 'available' || availability.status === 'failed');

  async function save() {
    const userId = session?.user.id;
    if (!canContinue || !userId) return;
    setSaving(true);
    setSaveError(null);
    try {
      const profile = await createProfile(userId, name);
      // The auth gate sees the profile and moves on to the chats (or a remembered page).
      queryClient.setQueryData(profileQueryKey(userId), profile);
    } catch (e) {
      if (e instanceof UsernameTakenError) {
        setChecked({ status: 'taken', name, justTaken: true });
      } else if (e instanceof UsernameInvalidError) {
        setSaveError(e.message);
      } else {
        setSaveError(friendlyAuthError(e).message);
      }
      setSaving(false);
    }
  }

  return (
    <Screen keyboard scroll className="justify-between pb-2xl pt-lg">
      <View className="gap-xl">
        <AuthHeader title="Choose your username" subtitle="this is how your person finds you" />

        <View className="items-center">
          <Avatar name={name || '?'} size={88} />
        </View>

        <View className="gap-sm">
          <Input
            label="Username"
            prefix="@"
            size="lg"
            value={name}
            onChangeText={onChange}
            onSubmitEditing={save}
            placeholder="yourname"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="username-new"
            textContentType="username"
            spellCheck={false}
            returnKeyType="done"
            autoFocus
            maxLength={24}
            editable={!saving}
          />
          <View
            className="min-h-[22px] flex-row items-center gap-xs px-lg"
            accessibilityLiveRegion="polite"
          >
            <StatusLine
              name={name}
              problem={problem}
              showCharsHint={showCharsHint}
              availability={availability}
              saveError={saveError}
            />
          </View>
        </View>
      </View>

      <View className="gap-sm pt-xl">
        <Button
          label="Continue"
          fullWidth
          loading={saving}
          disabled={!canContinue}
          onPress={save}
        />
        <Button
          variant="text"
          label="not you? sign out"
          onPress={() => signOut().catch(() => {})}
        />
      </View>
    </Screen>
  );
}

function StatusLine({
  name,
  problem,
  showCharsHint,
  availability,
  saveError,
}: {
  name: string;
  problem: string | null;
  showCharsHint: boolean;
  availability: Availability;
  saveError: string | null;
}) {
  if (saveError) return <Hint tone="error">{saveError}</Hint>;
  if (showCharsHint) return <Hint tone="muted">letters, numbers, _ and . only</Hint>;
  if (problem) return <Hint tone="muted">{problem}</Hint>;
  if (!name) return <Hint tone="muted">3–20 characters, starting with a letter</Hint>;

  switch (availability.status) {
    case 'checking':
      return <Hint tone="muted">checking…</Hint>;
    case 'available':
      return <Hint tone="success">@{availability.name} is available ✓</Hint>;
    case 'taken':
      return (
        <Hint tone="error">
          {availability.justTaken ? 'someone just took that one' : `@${availability.name} is taken`}
        </Hint>
      );
    case 'failed':
      return <Hint tone="muted">couldn&apos;t check right now</Hint>;
    default:
      return null;
  }
}

function Hint({ tone, children }: { tone: 'muted' | 'error' | 'success'; children: ReactNode }) {
  return (
    <Text variant="footnote" tone={tone}>
      {children}
    </Text>
  );
}
