# Roam Ireland: MVP plan + architecture (Dec 18 2026)

Friend's idea (source doc: Roam_Ireland_Project_Overview.docx). Goal: smallest build that tests the core loop locally before any spend.

## Research basis
- Competitor: completeireland.com (same concept, web-only Lovable build, stats look like demo data). WAW Passport (€10, 188 stamps) shows appetite for collecting places.
- Data: Fáilte Ireland Activities & Attractions open data, CC BY 4.0, free API (data.gov.ie). OSM is ODbL (attribution + share-alike on derived DBs), so be careful.
- Category risk: retention (Niantic shut most non-Pokémon titles; Geocaching active finders 1.85M→1.61M 2024→25).
- Costs: Apple Dev €98.99/yr; Google Play $25 once; Supabase Free (500MB DB, 50k MAU, pauses when inactive) → Pro $25/mo; PostGIS on all plans; MapLibre free (BSD), pay only for tiles; Mapbox mobile 25k MAU free.
- Expo: expo-location foreground is enough for MVP; background geofencing needs a dev build and is unreliable, so skip it. @expo/app-integrity wraps App Attest / Play Integrity.

## Stack
- App: Expo (React Native + TypeScript), iOS + Android from one codebase. EAS Build, TestFlight + Play internal testing.
- Maps: MapLibre RN + a free/cheap vector tile source (MapTiler free tier / OpenFreeMap; verify limits).
- Backend: Supabase: Postgres + PostGIS, Auth (Apple, Google, email), Storage (photos), Edge Functions (check-in, scoring), RLS on every table.
- Analytics/crash: PostHog EU + Sentry. Push: Expo Notifications.
- Admin: Supabase table editor at first; a small admin web later.

## Data model
profiles(id, display_name, avatar, visibility, created_at)
places(id, name, county, category, geog geography(Point), radius_m, description, access_notes, safety_notes, source, licence, attribution, status, last_reviewed)
challenges(id, place_id, title, task, difficulty, xp, evidence: gps|gps+photo, active_from/to)
checkins(id, user_id, place_id, challenge_id, geog, accuracy_m, client_ts, server_ts, photo_path, mocked bool, integrity_ok bool, status: accepted|pending|rejected, xp_awarded)
badges(id, code, rule_json), user_badges(user_id, badge_id, earned_at)
friendships(user_id, friend_id, status)
reports(id, user_id, place_id, reason, status)
Views: user_progress (xp, level, counties), friend_leaderboard.

## Check-in flow (server decides, never the client)
App sends lat/lng, accuracy, timestamp, mock flag, (later) integrity token, optional photo
→ Edge Function `checkin`:
1. auth + rate limit
2. reject if accuracy > ~100 m or mock flag set
3. PostGIS ST_DWithin(place.geog, point, place.radius_m + small buffer)
4. "impossible travel" check vs the user's last check-in (speed > ~150 km/h → pending)
5. one accepted check-in per user/place/challenge
6. award XP + county stamp + badges in a transaction; photo → pending review if required
Photos: resize + re-encode on device (strips EXIF), private bucket, signed URLs.

## Phases (part-time evenings/weekends, rough)
0. Validate (1–2 wk): name check, talk to 10–15 people, pick a pilot area, curate 30–50 places in a sheet (+1 flagship per county for the passport).
1. Core loop (3–4 wk): auth, map/list, place detail, check-in function, XP/stamps, passport screen.
2. Social + polish (1–2 wk): friends, friend leaderboard, weekly challenge, report button, privacy policy, in-app account deletion (App Store rule).
3. Closed beta (4–6 wk): 20–50 testers via TestFlight / Play internal.
Gate: agree targets BEFORE the beta (e.g. % doing a 2nd and 3rd check-in, week-2/week-4 return, invites). Hit them → expand county by county + talk to tourism/council partners. Miss them → stop, little lost.

## Out of scope for the MVP
Subscriptions, sponsors, background tracking, chat, user-generated places, AI recommendations, navigation.

## MVP cost
~€130 one-off (Apple + Google + domain) + €0/mo on the free tiers during beta, ~€25/mo (Supabase Pro) once public.
