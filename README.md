# Nyra — companion & link apps

One repo, **two apps in one codebase** (you choose which at first launch), one backend
(the deployed [nyra-brain](https://github.com/smdsqb/nyra-brain) — this repo never touches
the backend), and CI that builds **Android APK** and **Windows EXE** on every push/merge.

- **Dad's phone (Owner / "Nyra Link")** — the glasses pair with THIS phone first, always.
  It shares contacts, Wi‑Fi and live location with Nyra, and mints the codes family
  members use. It sees calm status — **never error alarms**.
- **Family phones (Companion)** — claim the six-digit code and receive what matters:
  medicine taken/stopped, falls, calls, low battery. Full-screen urgent alerts with
  one-tap calling. No alarm ever goes to Dad's phone.

Backend contract: REST only — `/api/pair`, `/api/events`, `/api/notify`, `/api/schedule`,
`/api/contacts`, `/api/verification`, `/api/memory`. Nothing invented, nothing else called.

---

## Test it WITHOUT a phone (pick any)

| Where | What you get | How |
| --- | --- | --- |
| **Browser (full data)** | The whole app, both roles, live against a real nyra-brain | The sandbox **preview link** in the chat (same-origin `/api` proxy — scripts/preview-server.mjs). |
| **Your PC (browser)** | Same as above, run locally | `npm run preview` → http://localhost:3000 (serves `dist/` + proxies `/api` to nyra-brain). |
| **Browser showcase** | All UI flows, demo pairing; live data needs a proxy so API cards may say "can't reach" honestly | One-time: repo **Settings → Pages → Source: GitHub Actions**, then run the *Web (GitHub Pages)* workflow manually → https://smdsqb.github.io/nyra_app/ |
| **Your PC (Android emulator)** | Exactly the APK experience | Install [Android Studio](https://developer.android.com/studio) → Device Manager → create a Pixel (API 34) → start it → drag `Nyra.apk` onto the emulator window. Done. |
| **Browser via APK (no install)** | Runs the actual APK remotely | Upload the APK to **https://appetize.io** (free tier) — it runs on a virtual Android in your tab. |
| **Windows .exe** | The desktop build (same-origin `/api` proxy built in — full live data) | Download `Nyra-Portable-1.0.0.exe` from a GitHub Release → run. No install. |

**5-minute demo script** (works in every environment above):

1. Open the app → **"Dad's phone"** → link Nyra (mint the code, "say it to Nyra", confirm).
2. Share tab → give her Wi‑Fi, share a contact, switch on live location (see it on the map).
3. Family tab → mint a family code.
4. Switch role (Settings → Switch role) → **"Family member's phone"** → pair with that code.
5. Home shows "Nyra is looking after him." · Medicines → Add Glycomet 500 mg →
   **"Dose time is now — simulate"** → green card lands in the feed.
6. In another browser/tab (same pairing!), stay on Alerts, then from the harness
   (https://nyra-brain.vercel.app) hit **Simulate fall** → full-screen urgent overlay
   with map + **tap-to-call**.
7. "I'm okay" → the green resolution card replaces the alarm. Nothing dinged Dad's phone.

---

## What's in the box

```
src/
  api/          typed REST client (contract-mirrored) + React Query hooks (20 s polling)
  logic/        pure logic: severity map, dedup, E.164 phones, schedule parsing (unit-tested)
  push/         local notifications (zero-config) + guarded FCM module (activates with google-services.json)
  polling/      CriticalWatcher — diffed polls → quiet banner or full-screen critical overlay
  screens/
    Onboarding            3 slides → "whose phone is this?"
    pairing/              OwnerLink (mandatory glasses pairing) · CompanionPairing (claim code)
    owner/                Nyra status (calm) · Share (contacts/Wi-Fi/location) · Family codes
    companion/            Home (Dad's day) · Alerts · Medicines · Contacts · Memory · Devices · Settings · CriticalOverlay
  theme/        tokens + primitives (accent #2563EB, amber/red reserved for severity)
desktop/        Electron shell for the Windows .exe (custom nyra:// protocol, phone-shaped window)
scripts/        patch-android.mjs (installable release APK signing)
__tests__/      47 unit tests (vitest)
.github/        android-apk.yml · windows-exe.yml (build on every push + manual run)
```

## The pairing hierarchy (exactly as required)

1. **Glasses first-start pairs with Dad's phone, mandatorily.** The Owner app blocks
   everything until the direct link exists. The link is device-to-glasses (no cloud) —
   the phone mints the code, Nyra confirms it back.
2. **Family codes exist only after that link.** The Family tab (on Dad's phone) mints
   the six-digit code that companion apps claim. A companion phone can never become the
   glasses' home base, and never sees Dad's contacts/Wi-Fi/location.
3. **Gramps never gets errors.** The owner phone has no alerts tab, no push registration,
   and its status screen uses calm words only.

## CI — both binaries on every push/merge

| Workflow | Runner | Produces |
| --- | --- | --- |
| **Android APK** | ubuntu | `Nyra.apk` (release, debug-signed, installable) — artifact on every run, attached to a GitHub Release on main |
| **Windows EXE** | windows | `Nyra-Setup-1.0.0.exe` (installer) + `Nyra-Portable-1.0.0.exe` — artifact on every run, Release on main |
| **Web showcase** | ubuntu | GitHub Pages site (run manually once Pages is enabled — see the browser row above) |

Triggers: every branch push (covers merges) + **Run workflow** button (workflow_dispatch).
All of them run unit tests + typecheck first.

## Firebase / FCM (optional — the app works without it)

- **Zero-config mode (default):** no Firebase anywhere. Polling every 20 s + on every
  focus; polled critical events raise local notifications (`nyra-critical` channel,
  IMPORTANCE_MAX, bypass-DND).
- **Real remote push:** drop your `google-services.json` in the repo root, add
  `@react-native-firebase/app` + `@react-native-firebase/messaging` — `src/push/fcm.ts`
  activates automatically (config-plugin is conditional in `src/push/fcm.ts → getConfigPlugins`).
  The backend side should move to **FCM HTTP v1** — exact patch for `lib/channels.ts`
  in [backend-notes.md](./backend-notes.md).
- iOS: same Firebase project + APNs key upload; pairing/claim code is identical.

## Local development

```bash
npm install
npx vitest run          # 47 logic tests
npx tsc --noEmit        # strict typecheck
npm run web             # browser at http://localhost:8081
npm run android         # device/emulator with Metro
npx expo export --platform web   # static build in dist/ (what the .exe wraps)
```

`.env.example` documents `EXPO_PUBLIC_API_BASE_URL` (default: https://nyra-brain.vercel.app).
You can also just change the backend URL at runtime in **Settings → Test connection**.

## Honest notes

- The **direct link** (Dad's phone ↔ glasses) is stored on the phone; until real glasses
  exist, Nyra's "confirmation" is typed on this screen — labelled as a demo handshake.
- Wi‑Fi password lives **only** in this phone's secure storage; only the SSID is logged
  to the event feed (Android apps can't read saved Wi‑Fi passwords on 10+, production
  will use WifiNetworkSuggestion — the allowance UX is already correct).
- The backend `POST /api/notify` is used for location shares and test fan-outs (its
  `data` field carries lat/lng); when no SMS/push keys are set on the backend, delivery
  is honestly labelled "simulated" in the UI.
- Contacts access is unavailable in browsers/desktop builds — the Owner Share screen
  says so and offers manual add; everything else works identically.
