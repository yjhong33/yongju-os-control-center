import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import test from "node:test";
import { V2_NAV_KEYS, V2_PRIMARY_NAV, V2_SETTINGS_NAV, resolveNavHref } from "../app/components/v2/nav-config.mjs";

const routeFile = href => `app${href === "/" ? "" : href}/page.tsx`;

test("v2 primary navigation is exactly 홈·캘린더·프로젝트·보관함 plus settings (D-2)", () => {
  assert.deepEqual(V2_PRIMARY_NAV.map(item => item.label), ["홈", "캘린더", "프로젝트", "보관함"]);
  assert.deepEqual(V2_NAV_KEYS, ["home", "calendar", "projects", "archive", "settings"]);
  assert.equal(V2_SETTINGS_NAV.label, "설정 · 연결");
});

test("no generative AI workroom entry in the v2 menu (D-016)", () => {
  assert.ok(![...V2_PRIMARY_NAV, V2_SETTINGS_NAV].some(item => /workroom|AI/i.test(item.href + item.label)));
});

test("unavailable menus render without a link and explain why", () => {
  for (const item of [...V2_PRIMARY_NAV, V2_SETTINGS_NAV].filter(entry => !entry.available)) {
    assert.equal(resolveNavHref(item), null);
    assert.ok(item.pendingReason, `${item.key} needs a pending reason`);
  }
});

test("every linked menu points at an existing route or names the work that creates it (D-3)", () => {
  for (const item of [...V2_PRIMARY_NAV, V2_SETTINGS_NAV].filter(entry => entry.available)) {
    const href = resolveNavHref(item);
    assert.ok(existsSync(routeFile(href)) || item.dependsOn, `${item.key} -> ${href} has no route and no dependsOn`);
  }
});

test("projects keep the existing /life page reachable until FE-2 ships", () => {
  const projects = V2_PRIMARY_NAV.find(item => item.key === "projects");
  assert.equal(resolveNavHref(projects), "/life");
  assert.ok(existsSync("app/life/page.tsx"));
});
