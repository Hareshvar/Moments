import { Tabs } from 'expo-router/tabs';

import { TabBar } from '@/components/TabBar';
import { colors } from '@/theme/tokens';
import { useScheme } from '@/theme/use-scheme';

/** Chats and Profile, with the floating glass tab bar from `chats_list`. */
export default function TabsLayout() {
  const scheme = useScheme();
  return (
    <Tabs
      tabBar={(props) => <TabBar {...props} />}
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: colors[scheme].background },
      }}
    >
      <Tabs.Screen name="chats" options={{ title: 'Chats' }} />
      <Tabs.Screen name="settings" options={{ title: 'Profile' }} />
    </Tabs>
  );
}
