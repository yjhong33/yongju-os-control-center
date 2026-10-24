const PREFIX = "ux18:";

export function decodeProjectCursor(value) {
  if (typeof value !== "string" || !value.startsWith(PREFIX)) {
    return { historyToken: value || null, scheduled: null };
  }
  try {
    const parsed = JSON.parse(Buffer.from(value.slice(PREFIX.length), "base64url").toString("utf8"));
    if (parsed?.v !== 1 || !(parsed.historyToken === null || typeof parsed.historyToken === "string") || !(parsed.scheduled === null || typeof parsed.scheduled === "object")) throw new Error("invalid");
    return parsed;
  } catch {
    // Never pass a private schedule envelope to Gmail as an opaque page token.
    return { historyToken: null, scheduled: null };
  }
}

export function encodeProjectCursor({ historyToken = null, scheduled = null }) {
  if (!scheduled) return historyToken;
  return `${PREFIX}${Buffer.from(JSON.stringify({ v: 1, historyToken, scheduled }), "utf8").toString("base64url")}`;
}
