// Project-specific screens (UX-02). A module is shown for a project only through an explicit link to that project's ID —
// never by matching its title. Links come from PROJECT_MODULE_LINKS (permanent, by real project ID) or a choice the user
// made on this browser (localStorage). A server-side field would make the browser choice follow the user across devices;
// that needs a schema change and is proposed separately (docs/results/UX-02-projects-settings-theme.md).

// kind "work": a real work project (shown first in the list). kind "dev": the YONGJU OS build log, kept apart from work.
// "patent" needs Codex's server allowlist/CHECK to include it before it can be saved to the account (docs/contracts/ux-04-work-projects.md).
export const PROJECT_MODULES = Object.freeze({
  lam: Object.freeze({ id: "lam", kind: "work", label: "Lam 온보딩", summary: "온보딩 일정·수업 자료·학습 기록" }),
  patent: Object.freeze({ id: "patent", kind: "work", label: "특허 사업화", summary: "특허 진행·자료·지원사업 준비" }),
  "yongju-os": Object.freeze({ id: "yongju-os", kind: "dev", label: "YONGJU OS 개발 기록", summary: "개발 과정·결정·완료/남은 작업" }),
});

/** Permanent links by real project ID (app D1 `life_projects.id`). Empty until confirmed IDs are recorded here. */
export const PROJECT_MODULE_LINKS = Object.freeze({});

const KEY = id => `yj-project-module:${id}`;

export function moduleForProject(projectId, storage = globalThis.localStorage) {
  if (!projectId) return null;
  const fixed = PROJECT_MODULE_LINKS[projectId];
  if (fixed && PROJECT_MODULES[fixed]) return { module: fixed, source: "code" };
  try {
    const chosen = storage?.getItem(KEY(projectId));
    if (chosen && PROJECT_MODULES[chosen]) return { module: chosen, source: "browser" };
  } catch { /* storage blocked */ }
  return null;
}

export function linkProjectModule(projectId, module, storage = globalThis.localStorage) {
  try {
    if (module && PROJECT_MODULES[module]) storage?.setItem(KEY(projectId), module);
    else storage?.removeItem(KEY(projectId));
    return true;
  } catch { return false; }
}

/** The project linked to a module (for "‹ 프로젝트" back links from a module opened directly). */
export function projectForModule(module, projectIds, storage = globalThis.localStorage) {
  return projectIds.find(id => moduleForProject(id, storage)?.module === module) ?? null;
}
