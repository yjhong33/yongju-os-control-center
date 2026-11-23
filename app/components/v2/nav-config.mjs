// v2 navigation (REDESIGN-002 D-2, D-3; UX-02). Five primary menus (NA-01 added Attention third), labelled in English since UX-09: Home·Calendar·Projects·Settings.
// Retired independent archive bookmarks redirect to preserved records inside Tasks.
// `available: false` items render as non-links with "준비 중" until their screen exists.
// `interimHref` keeps an existing page reachable until the v2 destination ships (D-3: never block old routes first).

import { IS_FRIENDS } from "../../../lib/app-edition.mjs";

// Friends' build: no Attention tab (owner's Gmail) and no Calendar tab (Google Calendar is not connected there).
export const V2_PRIMARY_NAV = Object.freeze([
  Object.freeze({ key: "home", label: "Home", href: "/", available: true }),
  Object.freeze({ key: "calendar", label: "Calendar", href: "/calendar", available: true }),
  // NA-01 (2026-11-11): Needs Attention is its own tab, third in the bar. The badge counts mail to confirm (no Promotions).
  Object.freeze({ key: "attention", label: "Attention", href: "/attention", available: true }),
  Object.freeze({ key: "projects", label: "Projects", href: "/projects", available: true }),
  Object.freeze({ key: "settings", label: "Settings", href: "/settings", available: true }),
].filter(item => !(IS_FRIENDS && (item.key === "attention" || item.key === "calendar"))));

export const V2_NAV_KEYS = Object.freeze(V2_PRIMARY_NAV.map(item => item.key));

/** Screens that belong under a primary menu (e.g. 메모 보관함 under 설정). */
export const V2_NAV_PARENT = Object.freeze({ archive: "settings", lam: "projects" });

/** The href a link should actually use today (interim route while the v2 page is pending). */
export function resolveNavHref(item) {
  if (!item.available) return null;
  return item.interimHref ?? item.href;
}
