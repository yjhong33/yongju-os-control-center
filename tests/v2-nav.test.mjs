import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import test from "node:test";
import { V2_NAV_KEYS, V2_NAV_PARENT, V2_PRIMARY_NAV, resolveNavHref } from "../app/components/v2/nav-config.mjs";

const routeFile = href => `app${href === "/" ? "" : href}/page.tsx`;

test("v2 primary navigation is exactly Home·Calendar·Attention·Projects·Me (Me = My page, 2026-11-24); 보관함 sits under Settings (UX-02)", () => {
  assert.deepEqual(V2_PRIMARY_NAV.map(item => item.label), ["Home", "Calendar", "Attention", "Projects", "Me"]);
  assert.equal(V2_PRIMARY_NAV.at(-1).href, "/profile", "the last tab opens My page; Settings opens from there");
  assert.deepEqual(V2_NAV_KEYS, ["home", "calendar", "attention", "projects", "settings"]);
  assert.equal(V2_NAV_PARENT.archive, "settings");
  assert.ok(existsSync("app/archive/page.tsx"), "메모 보관함 URL stays");
});

test("no generative AI workroom entry in the v2 menu (D-016)", () => {
  assert.ok(!V2_PRIMARY_NAV.some(item => /workroom|AI/i.test(item.href + item.label)));
});

test("unavailable menus render without a link and explain why", () => {
  for (const item of V2_PRIMARY_NAV.filter(entry => !entry.available)) {
    assert.equal(resolveNavHref(item), null);
    assert.ok(item.pendingReason, `${item.key} needs a pending reason`);
  }
});

test("every linked menu points at an existing route or names the work that creates it (D-3)", () => {
  for (const item of V2_PRIMARY_NAV.filter(entry => entry.available)) {
    const href = resolveNavHref(item);
    assert.ok(existsSync(routeFile(href)) || item.dependsOn, `${item.key} -> ${href} has no route and no dependsOn`);
  }
});

test("projects open the v2 project screen; the old /life URL still exists and forwards", () => {
  const projects = V2_PRIMARY_NAV.find(item => item.key === "projects");
  assert.equal(resolveNavHref(projects), "/projects");
  assert.ok(existsSync("app/life/page.tsx"));
});
