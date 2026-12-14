import { View } from 'react-native';

/** "/" has nothing of its own: the auth gate sends you to welcome, username or chats. */
export default function Index() {
  return <View className="flex-1 bg-light-background dark:bg-dark-background" />;
}
