import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PageHeader } from '@/components/PageHeader';
import { Card, Text } from '@/components/ui';
import { maxContentWidth } from '@/theme/tokens';

const STEPS: { title: string; body: string }[] = [
  {
    title: 'Get Scriptable',
    body: 'Install Scriptable from the App Store. It’s free, and it draws the Moment widget.',
  },
  {
    title: 'Copy your widget script',
    body: 'In Moment, go to Profile → Widget → Copy widget script.',
  },
  {
    title: 'Paste it into Scriptable',
    body: 'Open Scriptable, tap +, paste, and tap the title to name it “Moment”. Tap Done.',
  },
  {
    title: 'Add the widget',
    body: 'Long-press your Home Screen, tap Edit → Add Widget → Scriptable. Pick small or medium and tap Add Widget.',
  },
  {
    title: 'Choose the script',
    body: 'Long-press the new widget → Edit Widget → Script → Moment. Leave the other options as they are.',
  },
  {
    title: 'Sign in to Safari',
    body: 'Tapping the widget opens Moment in Safari. If you use Moment from your Home Screen, sign in to Safari too: they keep separate logins.',
  },
];

const NOTES = [
  'iOS decides when widgets refresh, usually every few minutes. Low Power Mode makes it slower.',
  'With privacy mode on for that chat, the widget only ever shows blurred photos and no captions.',
  'Keep the script private: anyone with it can see your latest moments. If you shared it by mistake, tap Reset widget in Profile.',
  'Copying a new script resets the old one. Paste the new one into Scriptable in its place.',
];

/** "How to add the widget" (Implementation 5.4). The same steps are in docs/widget-setup.md. */
export default function WidgetSetup() {
  const insets = useSafeAreaInsets();
  return (
    <ScrollView
      className="flex-1 bg-light-background dark:bg-dark-background"
      contentContainerStyle={{ paddingTop: insets.top, paddingBottom: insets.bottom + 32 }}
    >
      <View
        className="w-full gap-lg self-center px-page-margin"
        style={{ maxWidth: maxContentWidth }}
      >
        <PageHeader
          title="Add the widget"
          subtitle="takes about two minutes"
          back
          fallback="/settings"
        />

        {STEPS.map((step, i) => (
          <Card key={step.title} className="flex-row gap-md">
            <View className="h-8 w-8 items-center justify-center rounded-full bg-light-accent dark:bg-dark-accent">
              <Text variant="headline" tone="on-accent">
                {i + 1}
              </Text>
            </View>
            <View className="flex-1 gap-xs">
              <Text variant="headline">{step.title}</Text>
              <Text tone="muted">{step.body}</Text>
            </View>
          </Card>
        ))}

        <View className="gap-sm pt-sm">
          <Text variant="footnote" weight={600} tone="muted" className="px-lg uppercase">
            Good to know
          </Text>
          {NOTES.map((note) => (
            <Text key={note} variant="footnote" tone="muted" className="px-lg">
              • {note}
            </Text>
          ))}
        </View>
      </View>
    </ScrollView>
  );
}
