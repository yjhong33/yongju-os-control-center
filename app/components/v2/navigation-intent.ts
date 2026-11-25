"use client";

const lastPreparedAt = new Map<string, number>();
const forgetError = () => undefined;

/** Prepare the page code and only local, read-only data after a user explicitly targets a main destination. */
export function prepareNavigation(href: string) {
  if (typeof window === "undefined") return;
  const pathname = new URL(href, window.location.origin).pathname;
  if (pathname === window.location.pathname) return;
  const now = Date.now();
  if (now - (lastPreparedAt.get(pathname) ?? 0) < 250) return;
  lastPreparedAt.set(pathname, now);

  if (pathname === "/") {
    // Same chunk as HomeDeferred; omit Calendar, whose request may contact Google.
    void import("@/app/home-screen").catch(forgetError);
    void Promise.all([import("./private-read"), import("@/app/home-reads"), import("./project/project-store"), import("./home/display-settings")])
      .then(([reads, urls, projects, settings]) => {
        const today = urls.kstToday();
        reads.primePrivateReads([urls.HOME_URLS.life, urls.HOME_URLS.attention, urls.HOME_URLS.tasks, urls.HOME_URLS.week(today)]);
        void projects.warmProjects();
        void settings.warmDisplaySettings();
      }).catch(forgetError);
  } else if (pathname === "/projects") {
    void import("@/app/projects/projects-screen").catch(forgetError);
    void Promise.all([import("./private-read"), import("./project/project-store"), import("./home/display-settings")])
      .then(([reads, projects, settings]) => {
        reads.primePrivateReads(["/api/life?view=life", "/api/library", "/api/project-modules"]);
        void projects.warmProjects();
        void settings.warmDisplaySettings();
      }).catch(forgetError);
  } else if (pathname === "/attention") {
    // Mailbox code plus its first page of this week's mail (no Gmail call, no whole-mailbox summary).
    void import("./attention/attention-screen").catch(forgetError);
    void import("./attention/attention-api").then(api => {
      const key = "inbox|all"; // the Mail screen's first view: this week's Inbox
      if (!api.listCache.has(key)) void api.attentionApi.list("all", "all", null, { label: null }).then(page => {
        if (!api.listCache.has(key)) api.listCache.set(key, { items: page.items, pinned: page.pinned ?? [], cursor: page.page.nextCursor ?? null, hasMore: page.page.hasMore, moreAvailable: page.sync?.moreAvailable ?? false, state: page.state });
      }).catch(forgetError);
    }).catch(forgetError);
  } else if (pathname === "/calendar") {
    // Code only; its event read may contact Google, so it starts when the screen mounts.
    void import("./calendar/calendar-live").catch(forgetError);
  } else if (pathname === "/settings") {
    void import("@/app/settings/settings-screen").catch(forgetError);
    // These two reads are local account data. Provider status and connection checks begin only after Settings mounts.
    void import("./private-read").then(reads => reads.primePrivateReads(["/api/projects", "/api/life?view=life"])).catch(forgetError);
  }
}
