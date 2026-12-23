import { requireOptionalNativeModule } from "expo";
import type * as SharingModule from "expo-sharing";
import { TurboModuleRegistry, type ViewInstance } from "react-native";
import type * as ViewShotModule from "react-native-view-shot";

// Both are loaded only when the phone app was built with them, so an older install opens instead of crashing.
const ViewShot: typeof ViewShotModule | null = TurboModuleRegistry?.get("RNViewShot") ? require("react-native-view-shot") : null;
const Sharing: typeof SharingModule | null = requireOptionalNativeModule("ExpoSharing") ? require("expo-sharing") : null;

/** Whether a share card can go out as a picture here; when it can't, only its words are shared. */
export const canSharePicture = Boolean(ViewShot && Sharing);

/** Turns the card on screen into a 1080 × 1920 picture and opens the phone's share sheet with it. */
export async function sharePicture(card: ViewInstance | null, title: string): Promise<boolean> {
  if (!ViewShot || !Sharing || !card) return false;
  if (!(await Sharing.isAvailableAsync())) return false;
  const file = await ViewShot.captureRef(card, { format: "png", quality: 1, result: "tmpfile", width: 1080, height: 1920 });
  await Sharing.shareAsync(file, { mimeType: "image/png", UTI: "public.png", dialogTitle: title });
  return true;
}
