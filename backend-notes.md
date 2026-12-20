# backend-notes.md — for the nyra-brain owner

The companion app (this repo) consumes **only** the documented nyra-brain REST contract:

| Endpoint | Used for | Notes |
| --- | --- | --- |
| `GET/POST /api/pair` | pairing (start / claim / remove / list) | exact request/response shapes, verbatim error strings surfaced |
| `GET /api/events?limit=50` | polling feed + alert history + verification state | polled every 20 s foreground, plus every focus |
| `POST /api/events` | owner-phone evidence (Wi‑Fi allowance, location shares) | `source:"api"` |
| `POST /api/notify` | test fan-out, dose-check simulation, location shares | `data.lat/lng` rides along |
| `GET/POST/DELETE /api/schedule` | medicines CRUD | `times` strictly `morning\|evening` |
| `GET/POST /api/contacts` | SOS fan-out list, order = call order | `{replace:true, contacts:[...]}` |
| `GET /api/verification` | Home "checking his medicine…" line | 15 s refresh |
| `GET/POST /api/memory` | "What Nyra remembers" screen | — |

**Never called by the app** (glasses-side brain): `/api/session`, `/api/parse-label`,
`/api/directions`, `/api/transit`, `/api/stt`, `/api/tts`, `/api/agent`, `/api/proactive`.

No endpoints were invented. Everything the app needs beyond this contract is done
client-side (pairing hierarchy, Wi‑Fi allowance storage, contact mirror, code minting for demo).

---

## 1) Push upgrade: legacy FCM → HTTP v1

`lib/channels.ts → sendPushToPairedApps()` currently posts to
`https://fcm.googleapis.com/fcm/send` with `FIREBASE_SERVER_KEY`. Legacy keys are
deprecated by Google and will stop working. Recommended upgrade — **same payload shape,
no app changes needed**:

```ts
// lib/channels.ts (HTTP v1)
import { getAccessToken } from "./fcmAuth"; // service-account JWT → OAuth2

async function sendPushToPairedApps(store, notification: AlertCard) {
  const token = await getAccessToken(); // https://oauth2.googleapis.com/token, scope messaging
  for (const app of store.pairedApps) {
    if (!app.pushToken) continue;
    await fetch(`https://fcm.googleapis.com/v1/projects/${PROJECT_ID}/messages:send`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        message: {
          token: app.pushToken,
          // data-only: the app extracts {type, severity} and deep-links to the right screen
          data: {
            type: notification.type,
            severity: notification.severity,
            title: notification.title,
            body: notification.body,
            eventId: notification.id,
          },
          android: {
            priority: notification.severity === "critical" ? "high" : "normal",
            notification: {
              channel_id: notification.severity === "critical" ? "nyra-critical" : "nyra-info",
            },
          },
        },
      }),
    });
  }
}
```

Setup: Firebase console → Project settings → Service accounts → generate a private key →
Vercel env `FIREBASE_SERVICE_ACCOUNT` (JSON). The client app already handles data-only
messages (type → severity → full-screen overlay for critical).

---

## 2) Durable store

The repo now persists to a JSON file (`NYRA_DATA_DIR`) which survives cold starts on a
single instance — but serverless instances are still ephemeral. When you move to a real
database (Vercel Postgres / Upstash Redis), **keep the exact REST shapes above** and the
app needs zero changes. One caveat the app already tolerates: if event ids are not
stable/persistent, the companion degrades to "first-poll adopts history silently" —
uuid ids that survive restarts keep the dedup exact.

---

## 3) The pairing hierarchy the app enforces (no backend change needed)

1. **Glasses first-start → Dad's phone.** The owner app mints a direct link code
   (device-to-glasses, no cloud) and stores the link locally. Family codes are only
   surfaced on the owner app AFTER this link exists.
2. **Separate codes for companions.** Companion apps claim `POST /api/pair start` codes
   (the code Nyra speaks). They receive alerts only — no phone data, no location, no
   glasses link.
3. **Gramps gets no errors.** The owner app never claims a backend pairing and never
   registers a push token; its status screen is calm-only.

If you later want this enforced server-side, the natural shape is a `role` field on
`PairedApp` (`"owner" | "companion"`) + rejecting `claim` when no owner-paired device
exists — but today's app works correctly without it.

---

## 4) Location shares arrive as events

The owner app posts `POST /api/notify {type:"info", data:{lat,lng,label}}` every 15 s
while location sharing is on. The companion renders any event carrying `data.lat/lng`
as a map card. If you'd rather have a first-class `location_update` type in the
`NotificationType` union later, the app's forward-compatible renderer will pick it up
automatically (unknown types render as neutral cards).
