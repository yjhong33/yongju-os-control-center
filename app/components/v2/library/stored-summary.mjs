/**
 * Read-time guard for `library_items.summary`.
 *
 * The Gmail diary-section import (lib/gmail/import-store.mjs) stores its provenance record — a versioned JSON object
 * `{version:1, sourceKind:'morning_diary_lam_section', sourceBodyHash, relationKind, sectionKey, lessonDate, dayNumber, …}` —
 * in the `summary` column, which every other library item uses for human-written text. This splits the two so the
 * detail screen never prints the JSON as "Saved text". The API already returns summary null plus `lesson` for these rows;
 * this stays as a guard (docs/contracts/library-summary-provenance.md).
 *
 * Only that exact shape is treated as metadata; any other summary, including other JSON-looking text a person
 * typed, is returned unchanged as text.
 *
 * @param {unknown} summary
 * @returns {{ text: string | null, provenance: null | { lessonDate: string | null, dayNumber: number | null, sourceHeading: string | null } }}
 */
export function splitStoredSummary(summary) {
  if (typeof summary !== "string" || !summary.trim()) return { text: null, provenance: null };
  const raw = summary.trim();
  if (!raw.startsWith("{")) return { text: summary, provenance: null };
  let meta;
  try { meta = JSON.parse(raw); } catch { return { text: summary, provenance: null }; }
  if (!meta || typeof meta !== "object" || Array.isArray(meta) || meta.version !== 1 || meta.sourceKind !== "morning_diary_lam_section") return { text: summary, provenance: null };
  return {
    text: null,
    provenance: {
      lessonDate: typeof meta.lessonDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(meta.lessonDate) ? meta.lessonDate : null,
      dayNumber: Number.isSafeInteger(meta.dayNumber) && meta.dayNumber > 0 ? meta.dayNumber : null,
      sourceHeading: typeof meta.sourceHeading === "string" && meta.sourceHeading.trim() ? meta.sourceHeading.trim() : null,
    },
  };
}
