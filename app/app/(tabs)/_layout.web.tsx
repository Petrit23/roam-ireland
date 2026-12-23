import { Tabs } from "expo-router/js-tabs";

import { FloatingTabBar } from "@/components/floating-tab-bar";
import { Icon } from "@/components/roam/Icon";
import { TabsGate } from "@/components/roam/TabsGate";
import { tabs } from "@/lib/tabs";
import { useRoam } from "@/lib/store";
import { useThemeColors } from "@/lib/theme";

export default function TabsLayout() {
  return (
    <TabsGate>
      <RoamTabs />
    </TabsGate>
  );
}

function RoamTabs() {
  const c = useThemeColors();
  // The Friends tab counts the friend requests waiting for your answer.
  const waiting = useRoam().incomingList.length;
  return (
    <Tabs
      screenOptions={{ headerShown: false, tabBarActiveTintColor: c.primary }}
      tabBar={(props) => <FloatingTabBar {...props} />}
    >
      {tabs.map((tab) => (
        <Tabs.Screen
          key={tab.name}
          name={tab.name}
          options={{
            title: tab.title,
            tabBarBadge: tab.name === "friends" && waiting > 0 ? waiting : undefined,
            tabBarIcon: ({ color, size, focused }) => <Icon name={tab.web} color={color} size={size} filled={focused} />,
          }}
        />
      ))}
    </Tabs>
  );
}
