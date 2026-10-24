// YONGJU OS's own build roadmap, in plain language for the owner — not a status dashboard.
// Update this list by hand as work actually starts/finishes. Never mark an item "done" without a shipped change.
export const ROADMAP_ITEMS = Object.freeze([
  { id: "rm-1", period: "This week", title: "Rebuild Home around the daily briefing", detail: "Date, today’s tasks, notes and learning on one screen", status: "in_progress" },
  { id: "rm-2", period: "This week", title: "Move the AI workroom to Gemini and simplify requests", detail: "Request directly without choosing a role or goal; deletable", status: "in_progress" },
  { id: "rm-3", period: "Next", title: "Real Google Calendar connection", detail: "Sync events after OAuth — not started", status: "planned" },
  { id: "rm-4", period: "Next", title: "Auto-collect lessons and briefings from Gmail", detail: "Capture mail automatically to type less — not started", status: "planned" },
  { id: "rm-5", period: "Later", title: "Visual refresh of Life, AI workroom and study log", detail: "Match Home’s colour and type — not started", status: "planned" },
]);

const STATUS_VALUES = new Set(["in_progress", "planned", "done"]);

export function validateRoadmapItems(items) {
  return items.every((item) => typeof item.id === "string" && typeof item.period === "string" && typeof item.title === "string" && STATUS_VALUES.has(item.status));
}

/**
 * @param {ReadonlyArray<{id: string, period: string, title: string, detail: string, status: string}>} items
 * @returns {Array<{period: string, items: Array<{id: string, period: string, title: string, detail: string, status: string}>}>}
 */
export function groupRoadmapByPeriod(items) {
  const groups = [];
  for (const item of items) {
    let group = groups.find((candidate) => candidate.period === item.period);
    if (!group) { group = { period: item.period, items: [] }; groups.push(group); }
    group.items.push(item);
  }
  return groups;
}

export function currentFocusItem(items) {
  return items.find((item) => item.status === "in_progress") ?? items.find((item) => item.status === "planned") ?? null;
}
