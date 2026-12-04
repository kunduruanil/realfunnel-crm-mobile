/** Bottom tab bar: Home, Inbox, Units, Visits, Studio. */
import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router/js-tabs';
import type { ColorValue } from 'react-native';

import type { IconName } from '@/components/ui';
import { colors, fonts } from '@/lib/theme';

const icon = (name: IconName) =>
  function TabIcon({ color }: { color: ColorValue }) {
    return <Ionicons name={name} size={22} color={typeof color === 'string' ? color : colors.muted} />;
  };

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.blue,
        tabBarInactiveTintColor: colors.muted,
        tabBarLabelStyle: { fontFamily: fonts.semibold, fontSize: 11 },
        tabBarStyle: { backgroundColor: colors.white, borderTopColor: colors.line },
      }}>
      <Tabs.Screen name="home" options={{ title: 'Home', tabBarIcon: icon('home-outline') }} />
      <Tabs.Screen name="inbox" options={{ title: 'Inbox', tabBarIcon: icon('file-tray-outline') }} />
      <Tabs.Screen name="units" options={{ title: 'Units', tabBarIcon: icon('grid-outline') }} />
      <Tabs.Screen name="visits" options={{ title: 'Visits', tabBarIcon: icon('car-outline') }} />
      <Tabs.Screen name="studio" options={{ title: 'Studio', tabBarIcon: icon('film-outline') }} />
    </Tabs>
  );
}
