import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { View, type ColorValue } from 'react-native';
import { Tabs } from 'expo-router/js-tabs';
import { colors, fonts, radius } from '@/lib/theme';

type IconName = ComponentProps<typeof Ionicons>['name'];

// Active tab = filled icon on a soft pill, as in the Stitch designs.
const icon = (outline: IconName, filled: IconName) =>
  ({ color, focused }: { color: ColorValue; focused: boolean }) => (
    <View style={{ paddingHorizontal: 14, paddingVertical: 3, borderRadius: radius.full, backgroundColor: focused ? colors.surfaceHigh : 'transparent' }}>
      <Ionicons name={focused ? filled : outline} size={22} color={typeof color === 'string' ? color : colors.onSurfaceVariant} />
    </View>
  );

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.onSurfaceVariant,
        tabBarLabelStyle: { fontFamily: fonts.bodySemi, fontSize: 11 },
        tabBarStyle: { backgroundColor: colors.surfaceLowest, borderTopColor: colors.outlineVariant, height: 86, paddingTop: 8 },
        sceneStyle: { backgroundColor: colors.background },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Home', tabBarIcon: icon('home-outline', 'home') }} />
      <Tabs.Screen name="explore" options={{ title: 'Explore', tabBarIcon: icon('compass-outline', 'compass') }} />
      <Tabs.Screen name="passport" options={{ title: 'Passport', tabBarIcon: icon('book-outline', 'book') }} />
      <Tabs.Screen name="friends" options={{ title: 'Friends', tabBarIcon: icon('people-outline', 'people') }} />
      <Tabs.Screen name="profile" options={{ title: 'Profile', tabBarIcon: icon('person-circle-outline', 'person-circle') }} />
    </Tabs>
  );
}
