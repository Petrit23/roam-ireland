# Roam Ireland: MVP

Gamified exploration of Ireland: find a place → check in on site (GPS, optional photo) → XP, county stamp, badges → compare with friends.
Built Dec 2026 to run at **€0** until you want iPhone testers via TestFlight.

```
app/        Expo SDK 58 app (iOS + Android, Expo Router, TypeScript)
supabase/   database: migrations (schema, game rules, security, storage), seeds, tests
tools/      import_failte.py: builds the places seed from Fáilte Ireland open data
```

## What's verified
- **Database: 46 automated tests pass** on Postgres 17 + PostGIS 3.5 against the real seed data:
  distance/radius rules, GPS-accuracy and fake-GPS rejection, impossible-travel review,
  photo rules, XP / county stamps / badges, duplicates, inactive/expired challenges,
  rate limiting, friends + leaderboard privacy, players unable to write scores directly,
  full account deletion. Run: `supabase/tests/run_local.sh` (needs local Postgres + PostGIS).
- **App:** `tsc --noEmit` clean, `expo-doctor` 20/20, iOS + Android JS bundles build.
- **Not yet verified:** running on a real phone, the storage migration (Supabase-only),
  that re-encoding the photo strips its metadata (check on a device).

## Set up (all free)
1. **Supabase:** create a free project (region *West EU (Ireland)*).
   - Authentication → Sign In / Providers → Email: turn **off "Confirm email"** for the beta
     (Supabase's built-in mailer only sends to your own team, 2 emails/hour).
2. **Database:** Project Settings → Database → copy the connection string (Session pooler), then from the repo:
   ```
   for f in supabase/migrations/*.sql supabase/seed/*.sql; do psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f "$f"; done
   ```
3. **App:** `cd app && cp .env.example .env.local`, fill in the Project URL + publishable key
   (Project Settings → API Keys), then `npm install && npx expo start`.
4. **Phone:** install **Expo Go** (App Store / Play Store), scan the QR code. No Apple developer account needed.

## Pilot data
- `tools/import_failte.py` keeps explorable places (castles, beaches, gardens, museums...) from Fáilte Ireland's
  *Activities and Attractions* dataset (**CC BY 4.0**, credited in the app) and drops businesses (restaurants,
  pubs, shops, tour operators, golf, spas). Their photos are **not** imported (image rights not covered).
- 1,350 places across the 26 ROI counties; **Kerry (130) is active**, the rest `under_review`.
  To pilot elsewhere: `python3 -I tools/import_failte.py attractions.csv --activate louth --activate meath > supabase/seed/02_places.sql`
- **Check every active place before the beta** (access, safety, still open). Write short descriptions.
- Northern Ireland's 6 counties need another source (Fáilte data is ROI only).

## Running it
- Approve a held check-in (SQL editor): `select public.review_checkin('<checkin id>', true);`
- See reports: `select * from public.reports where status = 'open';`
- Add a weekly challenge: insert into `public.challenges` with `is_weekly = true` and `active_from/active_to`.

## Rules (server-side, in `check_in`)
Rejected: fake GPS, accuracy worse than 100 m, further than radius + min(accuracy, 50 m), photo missing on a photo challenge.
Held for review: > 5 km from the previous check-in at > ~150 km/h. One completion per challenge. Max 10 attempts per 10 min.
Level = 1 + XP ÷ 500.

## Before going public
Custom SMTP (e.g. a free transactional email tier) for password reset + email confirmation; privacy policy;
Apple developer account (€98.99/yr) for TestFlight; Google Maps API key for Android store builds
(react-native-maps works in Expo Go without one).
