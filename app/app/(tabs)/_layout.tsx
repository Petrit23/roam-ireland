import { NativeTabs } from "expo-router/native-tabs";

import { usePlatformTabsOptions } from "@/components/native";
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
  const options = usePlatformTabsOptions();
  const c = useThemeColors();
  // The Friends tab counts the friend requests waiting for your answer.
  const waiting = useRoam().incomingList.length;
  return (
    <NativeTabs {...options} tintColor={c.primary} indicatorColor={c.primaryContainer} labelVisibilityMode="labeled">
      {tabs.map((tab) => (
        <NativeTabs.Trigger key={tab.name} name={tab.name}>
          <NativeTabs.Trigger.Icon sf={tab.sf} md={tab.md as never} />
          <NativeTabs.Trigger.Label>{tab.title}</NativeTabs.Trigger.Label>
          {tab.name === "friends" && waiting > 0 ? <NativeTabs.Trigger.Badge>{String(waiting)}</NativeTabs.Trigger.Badge> : null}
        </NativeTabs.Trigger>
      ))}
    </NativeTabs>
  );
}
