import * as Location from 'expo-location';

export type Fix = { lat: number; lng: number; accuracyM: number; isMocked: boolean };

/** Ask for "while using" permission only when the player taps Check in. */
export async function getFix(): Promise<Fix> {
  const { status } = await Location.requestForegroundPermissionsAsync();
  if (status !== 'granted') {
    throw new Error('Location permission is needed to check in. You can turn it on in Settings.');
  }
  const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
  return {
    lat: pos.coords.latitude,
    lng: pos.coords.longitude,
    // unknown accuracy is treated as poor; the server will ask the player to retry
    accuracyM: pos.coords.accuracy ?? 9999,
    isMocked: pos.mocked ?? false,
  };
}

/** Straight-line distance in metres (display only; the server does the real check). */
export function distanceM(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(bLat - aLat);
  const dLng = toRad(bLng - aLng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(aLat)) * Math.cos(toRad(bLat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
