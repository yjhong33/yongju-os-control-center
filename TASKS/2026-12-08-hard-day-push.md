# 고비 push: a lock-screen notification on a hard day (proposed)
Status: Proposed — needs owner approval before any work · Owner: Codex (backend) + Claude (frontend)
Requested by: owner 2026-12-08 (design canvas A6, reference: iPhone lock screen with a notification card)

Goal: on a hard day, one notification on the lock screen, e.g.
**30 Days · 오늘의 고비** — "10분 스트레칭 3일째예요. 지난 기록에서 18번 중 9번 끊겼던 날이에요."
Web Push works for the installed PWA (iOS/iPadOS 16.4+ only when added to the Home Screen; Android Chrome directly).
No native app is needed for this; widgets still are.

Why this needs approval: it adds secrets (VAPID key pair), a D1 table (remote migration) and a scheduled sender —
all outside the mobile-deploy exception ("Do not ... create resources ... run remote migrations").

## Proposed contract (Codex)
- Secrets: `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` (Worker secrets; public key also served below).
- Table `push_subscriptions(user_id, endpoint UNIQUE, p256dh, auth, created_at, last_sent_date, failures)`.
- `GET /api/push/key` → `{ publicKey }`.
- `PUT /api/push/subscription` body `{ endpoint, keys: { p256dh, auth }, clientMutationId }` → 204 (owner only, upsert).
- `DELETE /api/push/subscription` body `{ endpoint }` → 204.
- Sender: the existing daily cron (or a new 08:00 KST one, `0 23 * * *`) runs `dropoffCurve` per active challenge;
  for each user with `alerts.when === 'today'`, send one notification per user per day (`last_sent_date`), payload
  `{ title, body, url: "/projects/30days?id=<project>&tab=log", tag: "hardday:<project>:<date>" }`.
  404/410 from the push service deletes the subscription; other failures count up and stop after 3.
- Tests: route auth/ownership, upsert/delete, sender picks only today's hard-day users, one per day, 410 cleanup.

## Frontend (Claude, after the backend lands)
- `public/sw.js`: `push` → `showNotification(title, { body, tag, icon, badge, data.url })`; `notificationclick` →
  focus/open `data.url`. Registered from the app shell.
- 알림 받기 control in 내 정보 › 설정 (and once after the first hard-day sheet): asks permission only on a tap,
  shows 켜짐/꺼짐; on iOS outside the Home Screen app it shows 홈 화면에 추가 instead (no explanatory paragraph).
- Copy rules: one notification a day at most, only on a hard day, never in the first week of a challenge.
