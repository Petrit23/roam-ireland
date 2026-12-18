// Every call the app makes to the backend. Scores are never written here:
// the database functions (check_in etc.) decide everything server-side.
import { File } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { supabase } from './supabase';
import type {
  Badge, Challenge, CheckInResult, County, LeaderboardRow, Place, Profile, Progress,
} from './types';

const PHOTO_BUCKET = 'checkin-photos';
const PAGE = 1000; // PostgREST's default max rows per request

function unwrap<T>(res: { data: T | null; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data as T;
}

export async function fetchPlaces(): Promise<Place[]> {
  const all: Place[] = [];
  for (let from = 0; ; from += PAGE) {
    const rows = unwrap(
      await supabase.from('place_list').select('*').order('name').range(from, from + PAGE - 1),
    ) as Place[];
    all.push(...rows);
    if (rows.length < PAGE) return all;
  }
}

export async function fetchPlace(id: string): Promise<Place | null> {
  return unwrap(await supabase.from('place_list').select('*').eq('id', id).maybeSingle()) as Place | null;
}

export async function fetchChallenges(placeId: string): Promise<Challenge[]> {
  const now = new Date().toISOString();
  const rows = unwrap(
    await supabase.from('challenges').select('*').eq('place_id', placeId).order('xp'),
  ) as Challenge[];
  // hide challenges outside their active window (the server enforces this too)
  return rows.filter(
    (c) => (!c.active_from || c.active_from <= now) && (!c.active_to || c.active_to >= now),
  );
}

export async function fetchCounties(): Promise<County[]> {
  return unwrap(await supabase.from('counties').select('*').order('name')) as County[];
}

export async function fetchBadges(): Promise<Badge[]> {
  return unwrap(await supabase.from('badges').select('code,name,description,tier').order('threshold')) as Badge[];
}

export async function checkIn(args: {
  challengeId: string;
  lat: number;
  lng: number;
  accuracyM: number;
  isMocked: boolean;
  photoPath?: string | null;
}): Promise<CheckInResult> {
  return unwrap(
    await supabase.rpc('check_in', {
      p_challenge_id: args.challengeId,
      p_lat: args.lat,
      p_lng: args.lng,
      p_accuracy_m: args.accuracyM,
      p_is_mocked: args.isMocked,
      p_photo_path: args.photoPath ?? null,
    }),
  ) as CheckInResult;
}

/** Shrink + re-encode the photo (re-encoding drops the original metadata), then upload
 *  to the player's own folder. Returns the storage path for check_in. */
export async function uploadCheckInPhoto(localUri: string, userId: string, challengeId: string): Promise<string> {
  const rendered = await ImageManipulator.manipulate(localUri).resize({ width: 1600, height: null }).renderAsync();
  const saved = await rendered.saveAsync({ format: SaveFormat.JPEG, compress: 0.7 });
  const bytes = await new File(saved.uri).arrayBuffer();
  const path = `${userId}/${challengeId}-${Date.now()}.jpg`;
  unwrap(
    await supabase.storage.from(PHOTO_BUCKET).upload(path, bytes, { contentType: 'image/jpeg', upsert: false }),
  );
  return path;
}

export type MyCheckin = { created_at: string; place_id: string; county_code: string; category: string };

/** The player's accepted check-ins with each place's county + category (RLS: own rows only). */
export async function myCheckins(): Promise<MyCheckin[]> {
  const rows = unwrap(
    await supabase
      .from('checkins')
      .select('created_at, place_id, places(county_code, category)')
      .eq('status', 'accepted')
      .order('created_at'),
  ) as unknown as { created_at: string; place_id: string; places: { county_code: string; category: string } | null }[];
  return rows
    .filter((r) => r.places)
    .map((r) => ({ created_at: r.created_at, place_id: r.place_id, county_code: r.places!.county_code, category: r.places!.category }));
}

export async function myProgress(): Promise<Progress> {
  return unwrap(await supabase.rpc('my_progress')) as Progress;
}

export async function leaderboard(): Promise<LeaderboardRow[]> {
  return unwrap(await supabase.rpc('friends_leaderboard')) as LeaderboardRow[];
}

export async function myProfile(userId: string): Promise<Profile> {
  return unwrap(
    await supabase.from('profiles').select('id,display_name,visibility,friend_code').eq('id', userId).single(),
  ) as Profile;
}

export async function updateProfile(userId: string, patch: Partial<Pick<Profile, 'display_name' | 'visibility'>>) {
  unwrap(await supabase.from('profiles').update(patch).eq('id', userId));
}

export async function addFriend(code: string): Promise<string> {
  return unwrap(await supabase.rpc('add_friend', { p_code: code })) as string;
}

export async function incomingRequests(): Promise<{ requester: string; display_name: string }[]> {
  return unwrap(await supabase.rpc('incoming_friend_requests')) as { requester: string; display_name: string }[];
}

export async function respondToRequest(requester: string, accept: boolean): Promise<string> {
  return unwrap(
    await supabase.rpc('respond_friend_request', { p_requester: requester, p_accept: accept }),
  ) as string;
}

export async function reportPlace(placeId: string, userId: string, reason: string, details: string) {
  unwrap(await supabase.from('reports').insert({ place_id: placeId, user_id: userId, reason, details }));
}

/** App Store rule: in-app account deletion. Photos first (Storage API), then the account. */
export async function deleteAccount(userId: string) {
  for (;;) {
    const files = unwrap(await supabase.storage.from(PHOTO_BUCKET).list(userId, { limit: 100 })) as { name: string }[];
    if (!files.length) break;
    unwrap(await supabase.storage.from(PHOTO_BUCKET).remove(files.map((f) => `${userId}/${f.name}`)));
    if (files.length < 100) break;
  }
  unwrap(await supabase.rpc('delete_my_account'));
  await supabase.auth.signOut();
}
