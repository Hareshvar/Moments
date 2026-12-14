import { router } from 'expo-router';
import { View } from 'react-native';

import { Button, Screen, StateView } from '@/components/ui';

/**
 * Placeholder so the widget's `/view` address resolves and sign-in can return here
 * (Edge_Case AUTH-14). Phase 4 builds the viewer.
 */
export default function Placeholder() {
  return (
    <Screen>
      <StateView
        kind="empty"
        title="the viewer is coming soon"
        message="it arrives in phase 4"
        icon="photo-camera"
      />
      <View className="pb-2xl">
        <Button label="Back to chats" fullWidth onPress={() => router.replace('/chats')} />
      </View>
    </Screen>
  );
}
