// v2 navigation (REDESIGN-002 decisions D-2, D-3). Four primary menus plus settings.
// `available: false` items render as non-links with "준비 중" until their screen exists.
// `interimHref` keeps an existing page reachable until the v2 destination ships (D-3: never block old routes first).
// `dependsOn` names the unmerged work that creates the route, so tests can tell planned routes from typos.

export const V2_PRIMARY_NAV = Object.freeze([
  Object.freeze({ key: "home", label: "홈", href: "/", available: true }),
  Object.freeze({ key: "calendar", label: "캘린더", href: "/calendar", available: true }),
  Object.freeze({ key: "projects", label: "프로젝트", href: "/projects", interimHref: "/life", available: true, pendingReason: "v2 프로젝트 목록(FE-2) 전까지 기존 '나의 삶' 화면으로 연결합니다." }),
  Object.freeze({ key: "archive", label: "보관함", href: "/archive", available: true, dependsOn: "IMPL-01 /archive route (Codex)" }),
]);

export const V2_SETTINGS_NAV = Object.freeze({ key: "settings", label: "설정 · 연결", href: "/settings", available: true });

export const V2_NAV_KEYS = Object.freeze([...V2_PRIMARY_NAV.map(item => item.key), V2_SETTINGS_NAV.key]);

/** The href a link should actually use today (interim route while the v2 page is pending). */
export function resolveNavHref(item) {
  if (!item.available) return null;
  return item.interimHref ?? item.href;
}
