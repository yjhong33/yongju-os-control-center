/**
 * UX-18: a lesson saved from one section of a "[용주 아침 다이어리]" mail (Codex, docs/contracts/ux-18-gmail-learning.md)
 * rather than from a whole lesson mail. /api/lam-journal returns the section facts on the lesson itself
 * (sourceKind 'morning_diary_lam_section', sourceHeading, sectionKey, gmailMessageId, completeness, sourceSlide);
 * a raw versioned `summary` JSON or a `section` object are read the same way. Only stored facts are used — no date or
 * Day is guessed. The section's own text is the material; the whole diary mail stays one tap away (sourceRef).
 */
export type DiarySection = { sectionKey: string; heading: string | null; sourceMessageId: string | null; fullMailUrl: string | null;
  completeness: "inline_section" | "partial_reference" | "attachment_excerpt" | null; slide: number | null };
type Source = { summary?: unknown; section?: unknown; sourceKind?: unknown; sourceHeading?: unknown; sectionKey?: unknown; gmailMessageId?: unknown;
  completeness?: unknown; sourceSlide?: unknown; sourceRef?: string | null; originalUrl?: string | null };
const KIND = "morning_diary_lam_section";
export function diarySection(item: Source): DiarySection | null {
  let s: Record<string, unknown> | null = null;
  if (item.sourceKind === KIND) s = { sectionKey: item.sectionKey, sourceHeading: item.sourceHeading, sourceMessageId: item.gmailMessageId, completeness: item.completeness, sourceSlide: item.sourceSlide };
  else if (item.section && typeof item.section === "object") s = item.section as Record<string, unknown>;
  else if (typeof item.summary === "string" && item.summary.trim().startsWith("{")) { try { const m = JSON.parse(item.summary); if (m?.sourceKind === KIND || m?.sectionKey) s = m; } catch { s = null; } }
  if (!s || typeof s.sectionKey !== "string" || !s.sectionKey) return null;
  const url = item.originalUrl ?? item.sourceRef ?? null;
  const c = s.completeness;
  return { sectionKey: s.sectionKey, heading: typeof s.sourceHeading === "string" ? s.sourceHeading : null,
    sourceMessageId: typeof s.sourceMessageId === "string" ? s.sourceMessageId : null, fullMailUrl: url && /^https:\/\//.test(url) ? url : null,
    completeness: c === "inline_section" || c === "partial_reference" || c === "attachment_excerpt" ? c : null,
    slide: typeof s.sourceSlide === "number" && Number.isSafeInteger(s.sourceSlide) ? s.sourceSlide : null };
}
