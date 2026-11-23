# Settings preferences — proposed account storage (Codex)

Status: **proposed** (frontend shipped per device, 2026-11-22). No route, table or migration exists for this yet.

## Why

Settings was rebuilt as an iOS-style list of things a user actually sets. Five preferences are new. They are stored
today **on the device only** (`localStorage["yj-prefs"]`, `app/components/v2/settings/preferences.ts`), the same way
Dark mode (`yj-theme`) already works. That is right for Text size and Reduce motion (per-device on iOS too), but
**Open app to**, **Calendar default view** and **Badge on Attention tab** should follow the account so the phone and the
web match.

| Key | Values | Default | Scope after this contract |
| --- | --- | --- | --- |
| `textSize` | `small` · `default` · `large` | `default` | stays per device |
| `reduceMotion` | boolean | `false` | stays per device |
| `startScreen` | `home` · `calendar` · `attention` · `projects` · `30days` | `home` | account |
| `calendarView` | `month` · `week` · `day` | `month` | account |
| `tabBadge` | boolean | `true` | account |
| `displayName` | string ≤ 24 chars, or null (= "Yongju Hong") | `null` | account |

## Proposed API

Follow `/api/display-settings` (UX-18): one document per owner, whole-document PUT with compare-and-swap.

- `GET /api/preferences` → `200 { ok: true, item: { version, startScreen, calendarView, tabBadge, displayName } }`.
  No stored row → defaults with `version: 0`.
- `PUT /api/preferences` body `{ expectedVersion, startScreen?, calendarView?, tabBadge?, displayName? }` →
  `200 { ok: true, item }` · `409 { code: "version_conflict" }` · `400 { code: "invalid_contract" }` (unknown key or value)
  · `401` · `503 { code: "schema_required" }` before migration.
- Same auth gate and owner scoping as `/api/display-settings`. No other user's data, no secrets.

## Frontend plan once the route exists

`preferences.ts` reads the account document on first use, keeps `localStorage` as the offline/first-paint cache, and
writes account keys with the version. Until then every Settings row works per device and nothing claims to be synced.
