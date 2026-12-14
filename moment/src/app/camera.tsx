import { router } from 'expo-router';
import { View } from 'react-native';

import { Button, Screen, StateView } from '@/components/ui';

/**
 * Placeholder so the widget's `/camera` address resolves and sign-in can return here
 * (Edge_Case AUTH-14). Phase 3 builds the camera.
 */
export default function Placeholder() {
  return (
    <Screen>
      <StateView
        kind="empty"
        title="the camera is coming soon"
        message="it arrives in phase 3"
        icon="photo-camera"
      />
      <View className="pb-2xl">
        <Button label="Back to chats" fullWidth onPress={() => router.replace('/chats')} />
      </View>
    </Screen>
  );
}
