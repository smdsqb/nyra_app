# Nyra Companion

The family app for [Nyra](https://github.com/smdsqb/nyra) — smart glasses for an
older parent. This app is for the people around the wearer: it signs into the
household's [Nyra brain](https://github.com/smdsqb/nyra-brain) deployment with a
six-digit household code, keeps the medication schedule and emergency contacts
current, shows what Nyra permanently remembers (and lets you make her forget),
and pairs with the glasses so alerts land on the family's phones.

Built with Expo (SDK 58), React Native, Expo Router and TypeScript strict.
The design follows the [Nyra marketing site](https://nyra2026.vercel.app):
white surfaces, near-black text, one blue accent, generous whitespace, Inter,
and type sized for readers over sixty. No emoji clutter, no exclamation marks.

| | | |
| --- | --- | --- |
| ![Login](docs/screenshots/01-login.png) | ![Home](docs/screenshots/02-home.png) | ![Medications](docs/screenshots/05-medications.png) |
| ![Add dose](docs/screenshots/04-dose-form.png) | ![Family](docs/screenshots/06-family.png) | ![Memory](docs/screenshots/08-memory.png) |
| ![Add contact](docs/screenshots/07-contact-form.png) | ![Settings](docs/screenshots/09-settings.png) | ![Pairing](docs/screenshots/10-pair.png) |

## The two codes, in plain language

**Household code (sign-in).** The first device that opens the app creates the
household and receives a six-digit code. Write it down — it is shown exactly
once, and only its fingerprint is stored. Everyone else types that code to sign
in. Ten wrong tries close the door for fifteen minutes. Your sign-in token
lives in the phone's hardware-backed keystore, never in plain storage.

**Pairing code (glasses).** The glasses have no screen, so Nyra is the screen:
when pairing starts, she *speaks* a six-digit code. Open Pair this phone in
Settings, type what she says, and this phone starts receiving alerts. A new
code is issued every time you pair again, and a claimed code can only ever add
a companion phone — it cannot take over the owner link.

## Run it

```bash
npm install
cp .env.example .env        # EXPO_PUBLIC_BRAIN_URL — the brain to talk to

npm run android             # Android device or emulator
npm run ios                 # iOS simulator (macOS)
npm run web                 # browser, for a quick look
```

The brain URL is baked into the bundle at build time (`EXPO_PUBLIC_` variables
are inlined by Metro). The default is the production deployment,
`https://nyra-brain.vercel.app`.

### Look at it without a phone

- **Browser**: `npm run web` serves the app directly, but the brain does not
  send CORS headers, so API calls from the browser are blocked. Use the
  same-origin preview instead:
  ```bash
  npm run web:export          # expo export --platform web -> dist/
  NYRA_API_ORIGIN=https://nyra-brain.vercel.app npm run preview
  # open http://localhost:4173 — /api is proxied to the brain, no CORS
  ```
- **Android emulator**: Android Studio → Device Manager → any API 34+ device,
  then `npm run android`.
- **No install at all**: the CI APK (below) can be uploaded to
  [Appetize.io](https://appetize.io) and run in the browser on a free tier.

### The APK

Every push to `main` (and every manual *Run workflow*) builds a release APK:
`.github/workflows/android-release.yml` → Expo prebuild → Gradle
`assembleRelease`, signed with the debug key so it installs by sideloading.
Grab it from the **Actions** artifacts or the **android-latest** release.

## Screens and the brain routes behind them

Every shape in `src/lib/types.ts` mirrors the brain's own types — nothing is
invented. Where a screen needs something the brain did not have, the brain was
extended (see below), never faked client-side.

| Screen | What it does | Brain routes |
| --- | --- | --- |
| Login | household code sign-in, first-run registration | `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/session`, `POST /api/auth/logout` |
| Home | next dose, glasses battery, last activity, recent alerts | `GET /api/schedule`, `GET /api/events` |
| Medications | schedule with today's taken / due / missed; add, edit, remove | `GET/POST/DELETE /api/schedule` (edit composes delete + add; the brain has no PATCH) |
| Family | emergency fan-out list; import from phone contacts | `GET/POST /api/contacts` (a bare object is rejected by the brain — adds are an array of one; edits and removals use the documented `{replace:true}` flag) |
| Memory | what Nyra remembers; edit; make her forget | `GET/POST /api/memory`, `DELETE /api/memory?key=` (the forget endpoint) |
| Settings | pairing, notification preferences, sign out | `GET/POST /api/pair` (`action: start | claim | remove`) |

**Brain commit.** The auth endpoints and the memory forget endpoint did not
exist — they were added to nyra-brain (household accounts: register / login /
session / logout + `DELETE /api/memory`, all following the brain's own
conventions, with tests). The brain's device-contract endpoints stay tokenless
for the glasses; the app sends `Authorization: Bearer` on every call and the
new endpoints enforce it.

## Notification preferences

Two quiet toggles in Settings (attention alerts, everyday updates) live on the
device and gate what the foreground handler shows. Push delivery itself uses
Expo Notifications; the device token that reaches the brain's FCM HTTP v1
sender comes from `getDevicePushTokenAsync()` (`src/lib/fcmAuth.ts`). Without a
Firebase config in the build the app pairs anyway and reports push honestly as
pending — the brain logs the same. To enable real pushes: add
`google-services.json` (Android) to the build, and set
`FIREBASE_SERVICE_ACCOUNT` on the brain deployment.

## Tests and CI

```bash
npm run typecheck     # tsc --noEmit, strict
npm test              # vitest: brain client, API shapes, dose logic, token storage
```

- **CI** (`.github/workflows/ci.yml`) runs both on every push and PR.
- **APK** (`.github/workflows/android-release.yml`) builds on every push to
  `main` and on demand via *Run workflow*.

The dose logic mirrors the brain's own helpers (`dateKeyOf`,
`doseWindowOfHour`, `doseKeyOf`) and its state rules — morning doses open at
08:00, evening at 18:00, with a two-hour grace before a dose reads as missed.
Missed doses are highlighted in amber, never red-alarm noisy.

## Project structure

```
src/
  app/
    _layout.tsx          providers, fonts, the auth gate (Stack.Protected)
    login.tsx            household sign-in / first-run registration
    index.tsx            anchor route
    (tabs)/              home, medications, family, memory, settings
    dose.tsx             add/edit dose (modal)
    contact.tsx          add/edit family member, phone-contacts import (modal)
    memory-entry.tsx     add/edit/forget a memory (modal)
    pair.tsx             spoken-code pairing flow (modal)
  lib/
    brain.ts             typed fetch: bearer, verbatim errors, calm failures
    api.ts               one function per brain route
    types.ts             the contract, mirrored from the brain
    tokens.ts            session token: expo-secure-store (web preview: localStorage)
    auth.tsx             session lifecycle (verify at launch, sign in/out)
    doses.ts             pure dose-state logic, brain-mirrored
    prefs.ts             local notification preferences
    notify.ts            foreground handling + tap routing
    fcmAuth.ts           device push token for the brain's FCM v1 path
    theme.ts             design tokens from the marketing site
  components/ui.tsx      the calm design system
tests/                   vitest (client, shapes, dose logic, token storage)
```

## Honest limitations

- The brain keeps its state in a JSON file behind one process; the app
  therefore refetches on focus and every 30 seconds instead of caching.
- Web export is a preview surface: the browser bundle falls back to
  localStorage for the sign-in token, and the phone-contacts import needs a
  native device.
- Editing a medication or family member composes documented routes
  (delete + add, `{replace:true}`) because the brain exposes no PATCH or
  per-contact DELETE.

MIT — see [LICENSE](LICENSE).
