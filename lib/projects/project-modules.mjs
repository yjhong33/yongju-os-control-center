// Project-specific workspaces are selected by an explicit project ID, never by matching a title.
// Saved links are read from the owner-scoped server API. The browser helper below exists only to show legacy localStorage
// choices as a transfer candidate; it is never treated as an active account link or written automatically.

export const PROJECT_MODULES = Object.freeze({
  "yongju-os": Object.freeze({ id: "yongju-os", kind: "dev", label: "YONGJU OS Dev Log", summary: "Development history, decisions, done and remaining work", labelKo: "YONGJU OS 개발 기록", summaryKo: "개발 이력, 결정, 완료·남은 일" }),
  lam: Object.freeze({ id: "lam", kind: "work", label: "LAM Onboarding", summary: "Onboarding dates, lessons and study log", labelKo: "LAM 온보딩", summaryKo: "온보딩 일정, 레슨, 학습 기록" }),
  patent: Object.freeze({ id: "patent", kind: "work", label: "Patent Commercialization", summary: "Patent progress, documents and grant preparation", labelKo: "특허 사업화", summaryKo: "특허 진행, 서류, 지원사업 준비" }),
});

/** Reserved for fixed product links; user workspaces are stored in D1 and resolved by the authenticated API. */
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

/** A browser-only legacy choice is exposed as a transfer candidate; callers must never sync it without a user action. */
export function browserModuleCandidate(projectId, storage = globalThis.localStorage) {
  if (!projectId) return null;
  try { const candidateModule=storage?.getItem(KEY(projectId)); return candidateModule&&PROJECT_MODULES[candidateModule]?candidateModule:null; } catch { return null; }
}

export function clearBrowserModuleCandidate(projectId, storage = globalThis.localStorage) {
  try { storage?.removeItem(KEY(projectId)); return true; } catch { return false; }
}

/** The project linked to a module (for "‹ 프로젝트" back links from a module opened directly). */
export function projectForModule(module, projectIds, storage = globalThis.localStorage) {
  return projectIds.find(id => moduleForProject(id, storage)?.module === module) ?? null;
}
