import { LinearGradient } from 'expo-linear-gradient';
import { Redirect, router } from 'expo-router';
import type { ReactNode } from 'react';
import { View } from 'react-native';

import {
  Avatar,
  Badge,
  Button,
  Card,
  GlassPill,
  Input,
  Screen,
  StateView,
  Text,
  type TextVariant,
} from '@/components/ui';
import { devKitEnabled } from '@/lib/flags';
import { brandGradient, colors, radius, type Palette } from '@/theme/tokens';
import { useScheme } from '@/theme/use-scheme';

/**
 * Dev-only gallery of the UI kit, to compare against the Stitch screens.
 * It follows the iPhone's appearance: switch Light/Dark in Control Centre to check both.
 */
export default function UIKit() {
  const scheme = useScheme();
  if (!devKitEnabled) return <Redirect href="/" />;

  return (
    <Screen scroll>
      <View className="flex-row items-center justify-between pb-sm pt-md">
        <Button
          variant="icon"
          icon="arrow-back"
          accessibilityLabel="Back"
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
        />
        <GlassPill label={`following iPhone: ${scheme}`} />
      </View>
      <Text variant="large-title" accessibilityRole="header" className="pb-lg">
        UI kit
      </Text>

      <Section title="Colours">
        <Swatches palette={colors.light} label="light" />
        <Swatches palette={colors.dark} label="dark" />
        <LinearGradient
          colors={brandGradient}
          start={{ x: 0, y: 0.5 }}
          end={{ x: 1, y: 0.5 }}
          className="mt-sm h-12 items-center justify-center rounded-pill"
        >
          <Text variant="label-sm" tone="on-accent">
            brand-coral → brand-peach
          </Text>
        </LinearGradient>
      </Section>

      <Section title="Typography">
        {typeSamples.map(([variant, sample]) => (
          <View key={variant} className="gap-xs">
            <Text variant="label-sm" tone="muted">
              {variant}
            </Text>
            <Text variant={variant}>{sample}</Text>
          </View>
        ))}
        <Text variant="footnote" tone="muted" tabular>
          tabular times: 2m · 14m · 1h · Yesterday
        </Text>
      </Section>

      <Section title="Buttons">
        <Button label="Get started" fullWidth />
        <Button label="Send" icon="arrow-upward" size="md" />
        <Button label="Send code" fullWidth loading />
        <Button label="Verify & continue" fullWidth disabled />
        <View className="flex-row items-center gap-md">
          <Button variant="icon" icon="add" accessibilityLabel="Create a group" />
          <Button
            variant="icon-gradient"
            icon="photo-camera"
            iconSize={22}
            accessibilityLabel="Send a moment"
          />
          <Button
            variant="icon-gradient"
            icon="photo-camera"
            diameter={56}
            iconSize={26}
            accessibilityLabel="Open camera"
          />
          <Button variant="text" label="Decline" />
        </View>
      </Section>

      <Section title="Cards">
        <Card
          variant="interactive"
          accessibilityLabel="Riya, unread moment, iced matcha + sunshine, 2m"
        >
          <Avatar name="Riya" />
          <View className="min-w-0 flex-1">
            <View className="flex-row items-center justify-between gap-sm">
              <Text variant="headline" weight={700} numberOfLines={1}>
                Riya
              </Text>
              <Text variant="footnote" weight={600} tabular>
                2m
              </Text>
            </View>
            <View className="mt-xs flex-row items-center gap-sm">
              <PhotoStandIn className="h-6 w-6 rounded-sm" />
              <Text variant="footnote" weight={500} numberOfLines={1} className="flex-1">
                iced matcha + sunshine
              </Text>
            </View>
          </View>
          <Badge variant="dot" />
        </Card>
        <Card variant="interactive" accessibilityLabel="Maya, see you sunday, Yesterday">
          <Avatar name="Maya" />
          <View className="min-w-0 flex-1">
            <View className="flex-row items-center justify-between gap-sm">
              <Text variant="headline" weight={400} tone="muted" numberOfLines={1}>
                Maya
              </Text>
              <Text variant="footnote" tone="muted" tabular>
                Yesterday
              </Text>
            </View>
            <View className="mt-xs flex-row items-center gap-sm">
              <PhotoStandIn className="h-6 w-6 rounded-sm" />
              <Text variant="footnote" tone="muted" numberOfLines={1} className="flex-1">
                see you sunday
              </Text>
            </View>
          </View>
        </Card>
        <Card>
          <Text variant="headline">card-elevated</Text>
          <Text variant="footnote" tone="muted">
            surface at 70% with blur, 24 pt corners
          </Text>
        </Card>
      </Section>

      <Section title="Inputs">
        <Input
          label="Email address"
          icon="mail-outline"
          size="lg"
          placeholder="you@example.com"
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
        />
        <Input label="Username" prefix="@" size="lg" placeholder="yourname" autoCapitalize="none" />
        <Input label="Message" placeholder="message..." />
      </Section>

      <Section title="Avatars">
        <View className="flex-row items-end gap-md">
          <Avatar name="Riya" size={52} />
          <Avatar name="aarav.k" size={40} />
          <Avatar name="Maya Singh" size={32} />
          <View
            className="relative h-[52px] w-[52px]"
            accessible
            accessibilityLabel="Roomies group"
          >
            <View className="absolute left-0 top-0">
              <Avatar name="Riya" size={32} ring />
            </View>
            <View className="absolute bottom-0 right-0">
              <Avatar name="Maya" size={32} ring />
            </View>
          </View>
        </View>
      </Section>

      <Section title="On photos">
        <PhotoStandIn className="aspect-[4/5] w-[80%] self-start overflow-hidden rounded-photo">
          <View className="flex-1 justify-between p-md">
            <View className="flex-row justify-between">
              <GlassPill label="Riya · 2m" />
              <Badge variant="count" count={4} />
            </View>
            <View className="flex-row items-end justify-between">
              <Text variant="caption-photo" tone="on-photo" style={photoShadow}>
                golden hour on the roof
              </Text>
            </View>
          </View>
        </PhotoStandIn>
        <View className="flex-row items-center gap-sm">
          <Badge variant="count" count={1} />
          <Badge variant="count" count={4} />
          <Badge variant="count" count={12} />
          <GlassPill label="sent ✓" />
          <GlassPill label="Riya · 2m" scheme="dark" />
        </View>
      </Section>

      <Section title="Radii">
        <View className="flex-row flex-wrap gap-md">
          {(Object.keys(radius) as (keyof typeof radius)[]).map((name) => (
            <View key={name} className="items-center gap-xs">
              <View
                className="h-14 w-14 bg-light-surface-container dark:bg-dark-surface-container"
                style={{ borderRadius: Math.min(radius[name], 28) }}
              />
              <Text variant="label-sm" tone="muted">
                {name} {radius[name] > 100 ? 'pill' : radius[name]}
              </Text>
            </View>
          ))}
        </View>
      </Section>

      <Section title="States">
        <StateBox>
          <StateView kind="loading" />
        </StateBox>
        <StateBox>
          <StateView
            kind="empty"
            title="no chats yet"
            message="find your person"
            icon="favorite-border"
            action={{ label: 'Find your person', onPress: () => {} }}
          />
        </StateBox>
        <StateBox>
          <StateView kind="error" action={{ label: 'Try again', onPress: () => {} }} />
        </StateBox>
        <StateBox>
          <StateView kind="offline" />
        </StateBox>
      </Section>
    </Screen>
  );
}

const typeSamples: [TextVariant, string][] = [
  ['display-brand', 'Moment'],
  ['large-title', 'Chats'],
  ['title-2', 'Check your email'],
  ['headline', 'Riya'],
  ['body', 'share the moment you’re in, with the people you love'],
  ['footnote', 'iced matcha + sunshine'],
  ['caption-photo', 'golden hour on the roof'],
  ['label-sm', 'Riya · 2m'],
];

const photoShadow = {
  textShadowColor: 'rgba(0,0,0,0.45)',
  textShadowOffset: { width: 0, height: 1 },
  textShadowRadius: 6,
};

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View className="gap-md pb-2xl">
      <Text variant="title-2" accessibilityRole="header">
        {title}
      </Text>
      {children}
    </View>
  );
}

function Swatches({ palette, label }: { palette: Palette; label: string }) {
  return (
    <View className="gap-xs">
      <Text variant="label-sm" tone="muted">
        {label}
      </Text>
      <View className="flex-row flex-wrap gap-xs">
        {Object.entries(palette).map(([name, value]) => (
          <View key={name} className="w-[23%] gap-xs">
            <View
              className="h-10 rounded-md border border-black/10"
              style={{ backgroundColor: value }}
              accessibilityLabel={`${name} ${value}`}
            />
            <Text variant="label-sm" tone="muted" numberOfLines={1} style={{ fontSize: 10 }}>
              {name}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

/** Warm gradient in place of a photo until `assets/samples/` has real ones. */
function PhotoStandIn({ className, children }: { className?: string; children?: ReactNode }) {
  return (
    <LinearGradient
      colors={['#8A5A44', '#E39B6B', '#F6C9A0']}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      className={className}
    >
      {children ? (
        <LinearGradient
          colors={['transparent', 'rgba(11,11,15,0.75)']}
          pointerEvents="none"
          style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: '45%' }}
        />
      ) : null}
      {children}
    </LinearGradient>
  );
}

function StateBox({ children }: { children: ReactNode }) {
  return (
    <View className="h-[260px] overflow-hidden rounded-card bg-light-surface/70 dark:bg-dark-surface/70">
      {children}
    </View>
  );
}
