# Irish Roam

- The app is an Expo phone app under `expo/` (Expo Router, NativeWind). There is no web app and no backend yet. Why: the user asked for an iPhone and Android app.
- Screens follow the user's Stitch design; its tokens live in `expo/global.css`, `expo/lib/theme.ts` and `expo/tailwind.config.ts`, and the app is pinned to one dark appearance (`userInterfaceStyle: "dark"`). Why: the design has a single dark look.
- Game content and rules (questions, counties, places, XP, rewards, ranking) live in `expo/lib/game.ts` as pure functions with no `react-native` imports, tested by `expo/lib/game.test.ts` with `bun test`. Why: rules stay testable without a device.
- Progress is kept on the phone in `expo/lib/store.tsx` (React context saved to AsyncStorage); screens read and change it only through `useRoam()`. Why: one place to swap for a backend later.
- Shared screen pieces are in `expo/components/roam/`: `T` (type scale), `Icon` (Material Symbol name mapped to an SF Symbol), `Glyph` (the design's own marks) and `ui` (panels, pills, buttons, top bar). Why: screens stay consistent with the design.
- Tabs are defined once in `expo/lib/tabs.ts`; `app/(tabs)/_layout.tsx` uses `NativeTabs` and `_layout.web.tsx` uses `Tabs` with the floating bar. Why: Quick view must not drift from the phones.
