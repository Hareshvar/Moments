import { router, type Href } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PageHeader } from '@/components/PageHeader';
import { Divider, Section } from '@/components/SettingsList';
import { Avatar, Button, Icon, Input, PressableScale, StateView, Text } from '@/components/ui';
import { useAuth } from '@/features/auth/AuthProvider';
import {
  connectionsFrom,
  GROUP_MAX_OTHERS,
  GROUP_MIN_OTHERS,
  GROUP_NAME_MAX,
  useChats,
  useCreateGroup,
} from '@/features/chats/api';
import { personName } from '@/features/connections/api';
import { isNetworkError, loadErrorState } from '@/lib/errors';
import { clampVisible, visibleLength } from '@/lib/text-limit';
import { maxContentWidth } from '@/theme/tokens';
import { usePalette } from '@/theme/use-scheme';

/**
 * "New group" (Implementation 7c): a name and 2–5 of your connections, so 3–6 people
 * including you. Opened from the "+" on the chats list.
 */
export default function NewGroup() {
  const { session } = useAuth();
  const insets = useSafeAreaInsets();
  const palette = usePalette();
  const chats = useChats(session?.user.id);
  const create = useCreateGroup();
  const [name, setName] = useState('');
  const [picked, setPicked] = useState<ReadonlySet<string>>(() => new Set());

  const people = connectionsFrom(chats.data);
  const cleanName = name.trim();
  const count = picked.size;
  const sizeOk = count >= GROUP_MIN_OTHERS && count <= GROUP_MAX_OTHERS;
  const canCreate = cleanName.length > 0 && sizeOk && !create.isPending;

  const toggle = (id: string) =>
    setPicked((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else if (next.size < GROUP_MAX_OTHERS) next.add(id);
      return next;
    });

  const submit = () => {
    if (!canCreate) return;
    create.mutate(
      { name: cleanName, memberIds: [...picked] },
      { onSuccess: (chatId) => router.replace(`/chat/${chatId}` as Href) },
    );
  };

  // "3–6 people including you" (GRP-01).
  const sizeHint =
    count < GROUP_MIN_OTHERS
      ? `pick ${GROUP_MIN_OTHERS - count} more · 3–6 people including you`
      : count >= GROUP_MAX_OTHERS
        ? 'that’s the most: 6 people including you'
        : `${count + 1} people including you`;

  let body;
  if (chats.isPending) {
    body = <StateView kind="loading" />;
  } else if (chats.isError && !chats.data) {
    body = (
      <StateView
        {...loadErrorState(chats.error)}
        action={{ label: 'Try again', onPress: () => chats.refetch() }}
      />
    );
  } else if (people.length < GROUP_MIN_OTHERS) {
    body = (
      <StateView
        kind="empty"
        icon="group-add"
        title="connect with at least 2 people first"
        message="a group is you and 2–5 of your connections"
        action={{ label: 'Find people', onPress: () => router.replace('/search') }}
      />
    );
  } else {
    body = (
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ gap: 24, paddingBottom: 24 }}
      >
        <View className="gap-sm">
          <Input
            label="Group name"
            placeholder="group name"
            value={name}
            onChangeText={(t) => setName(clampVisible(t, GROUP_NAME_MAX))}
            returnKeyType="done"
            autoCapitalize="words"
          />
          {visibleLength(name) >= GROUP_NAME_MAX - 5 ? (
            <Text variant="label-sm" tone="muted" tabular className="px-lg">
              {visibleLength(name)}/{GROUP_NAME_MAX}
            </Text>
          ) : null}
        </View>

        <Section title="Who's in it" footer={sizeHint}>
          {people.map((person, i) => {
            const selected = picked.has(person.id);
            const full = !selected && count >= GROUP_MAX_OTHERS;
            const label = personName(person);
            return (
              <View key={person.id}>
                {i > 0 ? <Divider /> : null}
                <PressableScale
                  scaleTo={0.99}
                  onPress={() => toggle(person.id)}
                  disabled={full}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: selected, disabled: full }}
                  accessibilityLabel={`${label}, @${person.username}`}
                  className={full ? 'opacity-50' : undefined}
                >
                  <View className="min-h-[56px] flex-row items-center gap-md px-lg py-sm">
                    <Avatar name={label} size={40} />
                    <View className="min-w-0 flex-1">
                      <Text numberOfLines={1}>{label}</Text>
                      <Text variant="footnote" tone="muted" numberOfLines={1}>
                        @{person.username}
                      </Text>
                    </View>
                    <Icon
                      name={selected ? 'check-circle' : 'radio-button-unchecked'}
                      size={24}
                      color={selected ? palette.primary : palette.onSurfaceMuted}
                    />
                  </View>
                </PressableScale>
              </View>
            );
          })}
        </Section>

        {create.isError ? (
          <Text tone="error" className="px-lg" accessibilityLiveRegion="polite">
            {isNetworkError(create.error)
              ? "you're offline. try again in a moment"
              : "couldn't make the group. try again"}
          </Text>
        ) : null}
      </ScrollView>
    );
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      className="flex-1 bg-light-background dark:bg-dark-background"
    >
      <View
        className="w-full flex-1 self-center px-page-margin"
        style={{ maxWidth: maxContentWidth, paddingTop: insets.top }}
      >
        <PageHeader title="New group" subtitle="your closest few, in one chat" back />
        <View className="flex-1">{body}</View>
        {people.length >= GROUP_MIN_OTHERS ? (
          <View style={{ paddingBottom: insets.bottom + 16, paddingTop: 8 }}>
            <Button
              label="Create group"
              fullWidth
              disabled={!canCreate}
              loading={create.isPending}
              onPress={submit}
            />
          </View>
        ) : null}
      </View>
    </KeyboardAvoidingView>
  );
}
