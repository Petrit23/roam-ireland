// Gesture handler must load before navigation modules (Expo Router requirement).
import { GestureHandlerRootView } from "react-native-gesture-handler";
import "../global.css";
import { Inter_400Regular } from "@expo-google-fonts/inter/400Regular";
import { Inter_400Regular_Italic } from "@expo-google-fonts/inter/400Regular_Italic";
import { Inter_600SemiBold } from "@expo-google-fonts/inter/600SemiBold";
import { JetBrainsMono_600SemiBold } from "@expo-google-fonts/jetbrains-mono/600SemiBold";
import { PlusJakartaSans_600SemiBold } from "@expo-google-fonts/plus-jakarta-sans/600SemiBold";
import { PlusJakartaSans_700Bold } from "@expo-google-fonts/plus-jakarta-sans/700Bold";
import Constants from "expo-constants";
import { useFonts } from "expo-font";
import { Stack, ThemeProvider } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { colorScheme } from "nativewind";
import { useLayoutEffect } from "react";
import { Platform } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { LovablePreviewErrorReporter } from "../components/lovable-preview-error-reporter";
import { isEmbeddedWeb, LovablePreviewSafeArea } from "../components/lovable-preview-safe-area";
import { LovablePreviewTextSelection } from "../components/lovable-preview-text-selection";
import { LovableSimulatorGuard } from "../components/lovable-simulator-guard";
import { platformStackOptions } from "../components/native/stackOptions";
import { OSBridge } from "../components/os/OSBridge";
import { FinnFlight } from "../components/roam/FinnFlight";
import { ExpandHost } from "../components/ui/ExpandCard";
import { ReduceMotionSync, useEntranceReady } from "../lib/motion";
import { RoamProvider } from "../lib/store";
import { navigationThemes, palette, useAppColorScheme } from "../lib/theme";
import { ToastHost } from "../components/ui/Toast";

// Only Quick view has a document; the phone's type check has no DOM types.
declare const document: {
  documentElement: { classList: { toggle(token: string, force?: boolean): void } };
};

const userInterfaceStyle = Constants.expoConfig?.userInterfaceStyle ?? "light";

// A screen opened directly by a reload gets the home screen under it, so back works.
// Resolved from existing routes: an anchor naming a missing route throws on launch.
const homeRoutes =
  __DEV__ && isEmbeddedWeb
    ? require.context("./", true, /^\.\/(?:(?:\([^/]+\)\/)?index|\([^/]+\)\/_layout)\.[jt]sx?$/)
    : null;

/** Returns the route name of the app's home screen, or undefined when there is no single one. */
function findHomeRoute(routeFiles: string[]): string | undefined {
  const groups = routeFiles
    .filter((file) => /\/index\.[jt]sx?$/.test(file))
    .map((file) => /^\.\/(\([^/]+\))\//.exec(file)?.[1]);
  if (groups.includes(undefined)) return "index";
  if (groups.length !== 1) return undefined;
  // A group without its own _layout names its home route "(group)/index".
  const group = groups[0];
  // Expo Router splits an array group such as "(home,search)" into routes named per member.
  if (group?.includes(",")) return undefined;
  return routeFiles.some((file) => file.startsWith(`./${group}/_layout.`)) ? group : `${group}/index`;
}

export const unstable_settings = {
  get anchor() {
    return homeRoutes ? findHomeRoute(homeRoutes.keys()) : undefined;
  },
};

export default function RootLayout() {
  const scheme = useAppColorScheme();
  const entranceReady = useEntranceReady();
  const [fontsLoaded, fontsError] = useFonts({
    Inter_400Regular,
    Inter_400Regular_Italic,
    Inter_600SemiBold,
    JetBrainsMono_600SemiBold,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
  });

  useLayoutEffect(() => {
    // Native applies app.json's userInterfaceStyle itself; on web nothing reads it, so seed NativeWind's store.
    if (Platform.OS !== "web") return;
    // The saved "Light mode" choice takes over as soon as lib/store.tsx has read it; dark is the design's own look.
    colorScheme.set(userInterfaceStyle === "automatic" ? "dark" : userInterfaceStyle);
  }, []);

  useLayoutEffect(() => {
    // NativeWind's web store follows the OS while unpinned but only toggles <html>'s `dark` class from set().
    if (Platform.OS !== "web") return;
    document.documentElement.classList.toggle("dark", scheme === "dark");
  }, [scheme]);

  // A few milliseconds on Android and web, while storage answers which screens have had their entrance.
  if (!entranceReady) return null;
  // The design's faces load with the app; if they fail, the system face stands in rather than a blank screen.
  if (!fontsLoaded && !fontsError) return null;

  return (
    // Native gesture components need this root, and Expo Router does not provide it.
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <LovablePreviewErrorReporter>
          <LovablePreviewSafeArea>
            <LovableSimulatorGuard>
              <ThemeProvider value={navigationThemes[scheme]}>
                <LovablePreviewTextSelection />
                <ReduceMotionSync />
                <OSBridge />
                <StatusBar style={scheme === "dark" ? "light" : "dark"} />
                <ExpandHost>
                  <RoamProvider>
                    <Stack
                      screenOptions={{
                        headerShown: false,
                        ...platformStackOptions,
                        contentStyle: { backgroundColor: palette[scheme].background },
                      }}
                    >
                      {/* The word of the day opens as a card that rises from the bottom, as tall as what it holds. */}
                      <Stack.Screen
                        name="word"
                        options={
                          // Quick view has no sheets, so there the card is drawn over a dimmed Home by the screen itself.
                          Platform.OS === "web"
                            ? { presentation: "transparentModal", animation: "fade", contentStyle: { backgroundColor: "transparent" } }
                            : {
                                presentation: "formSheet",
                                sheetAllowedDetents: "fitToContents",
                                sheetGrabberVisible: true,
                                contentStyle: { backgroundColor: palette[scheme].card },
                              }
                        }
                      />
                    </Stack>
                    <FinnFlight />
                  </RoamProvider>
                </ExpandHost>
                <ToastHost />
              </ThemeProvider>
            </LovableSimulatorGuard>
          </LovablePreviewSafeArea>
        </LovablePreviewErrorReporter>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
