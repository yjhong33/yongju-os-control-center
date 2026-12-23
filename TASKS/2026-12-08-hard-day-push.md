# 고비 push: a lock-screen notification on a hard day
Status: Done (implemented by Claude, owner said "너가 해버려" 2026-12-08) · Not deployed until the owner says 배포
Requested by: owner 2026-12-08 (design canvas A6, reference: iPhone lock screen with a notification card)

Goal: on a hard day, one notification on the lock screen, e.g.
**30 Days · 오늘의 고비** — "10분 스트레칭 3일째예요. 지난 기록에서 18번 중 9번 끊겼던 날이에요."
Web Push works for the installed PWA (iOS/iPadOS 16.4+ only when added to the Home Screen; Android Chrome directly).

## What was built (no migration, no new secret required)
- Storage: `push_vapid` and `push_subscriptions` are created on first use (`CREATE TABLE IF NOT EXISTS`, like
  `personal_os_item_icons`), so the deploy migration gate and remote migrations are untouched.
- VAPID key: the Worker secret `VAPID_PRIVATE_JWK` wins if set; otherwise one P-256 key is generated once and kept in
  D1 `push_vapid`. `VAPID_SUBJECT` / `PUBLIC_ORIGIN` are optional. Moving the key to a secret later keeps working only
  if the same JWK is used (otherwise devices must re-subscribe).
- `lib/push/web-push.mjs`: VAPID JWT (RFC 8292) and aes128gcm payload encryption (RFC 8291) on WebCrypto, no package.
- Routes (`worker/private-api.mjs`, signed-in only):
  - `GET /api/push/key` → `{ ok, publicKey }`
  - `PUT /api/push/subscription` `{ endpoint, keys:{p256dh,auth}, lang }` → `{ ok, subscribed:true, welcomed }`;
    endpoint host must be a known push service (FCM, Apple, Mozilla, WNS). A new device gets one welcome push.
  - `DELETE /api/push/subscription` `{ endpoint }` → `{ ok, subscribed:false }`
- Sender: new cron `30 22 * * *` (07:30 KST) in `wrangler.jsonc`, the mobile-deploy cron allowlist and the friends
  deploy. `runHardDayPush` reads today's habits per person, uses the same `dropoffCurve` as the app, and sends one
  notification when a not-yet-done habit is on its hard day (`alert.when === 'today'`). Needs past runs, so a first
  challenge with no history never triggers. One per person per day (`last_sent_date`); 404/410 or 5 failures delete
  the device. At most 200 people per run.
- `public/sw.js`: push → notification (tag, icon, `data.url` same-origin only); click → focus/open that URL.
  Served publicly with `no-cache` via the gateway install assets.
- UI: 내 정보 › 화면 › **고비 알림** switch (Bell). States: on/off; "고비 알림 (홈 화면 앱에서)" disabled on iPhone
  Safari outside the Home Screen app; "고비 알림 (설정에서 허용)" when permission was denied. Permission is asked
  only on tap.

## Verification
- `tests/web-push.test.mjs` (decrypt round trip, VAPID JWT verify, 201/410/offline)
- `tests/hard-day-push-worker.test.mjs` (auth, host allowlist, welcome once, one per day, 410 cleanup, delete)
- `tests/push-alerts.browser.mjs` (switch → real SW + server + welcome push; CDP push shows the notification;
  reload keeps it on; off forgets the device; iPhone browser state)

## Limits
- Notifications arrive only for an installed Home Screen app on iPhone; the browser push service is not exercised in
  tests (stubbed), so the first real-device check happens after deploy.
- Exact delivery time depends on Apple/Google; the cron fires at 07:30 KST.
