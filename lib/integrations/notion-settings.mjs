// Notion settings integration point (설정 · 연결, REDESIGN-002 D8·M7).
// One place that turns backend state into the settings view model. Vocabulary follows the BE-8 contracts:
//   docs/contracts/notion-local-contract.md, notion-local-persistence.md (Codex be-8-local-persistence).
// The HTTP source below follows the confirmed app API (docs/contracts/notion-app-api.md). The settings UI must
// distinguish an absent route from authentication, response-format, server, and empty-target states.

export const NOTION_BACKEND = Object.freeze({
  available: false,
  pendingLabel: "not available yet",
  reason: "Couldn’t check the Notion connection. Check the API response and your sign-in.",
});

/** Target permission as the user sees it. `unverified` = never confirmed by a successful read/write. */
export const ACCESS = Object.freeze({
  read: { label: "Read only", tone: "neutral" },
  limited_write: { label: "Limited write", tone: "primary" },
  unverified: { label: "Permission unconfirmed", tone: "unverified" },
});

export const TARGET_STATUS = Object.freeze({
  unverified: { label: "Unchecked", tone: "neutral" },
  reading: { label: "Reading", tone: "learn" },
  read_ok: { label: "Read OK", tone: "done" },
  write_ok: { label: "Limited write · OK", tone: "done" },
  write_unverified: { label: "Limited write · write unconfirmed", tone: "learn" },
  needs_remap: { label: "Mapping needed", tone: "unverified" },
  permission_error: { label: "Insufficient permission", tone: "danger" },
  read_failed: { label: "Read failed", tone: "danger" },
  removed: { label: "Disconnected · records kept", tone: "neutral" },
});

/** Outbox item states (notion-local-persistence.md "persistent outbox"). */
export const OUTBOX_STATE = Object.freeze({
  pending: { label: "Waiting for manual apply", tone: "neutral", detail: "Not sent yet." },
  previewed: { label: "Ready to apply", tone: "learn", detail: "In the preview, Notion’s current value matches the base value." },
  applying: { label: "Applying", tone: "learn", detail: "Re-reading just before writing, then sending." },
  verifying: { label: "Checking", tone: "learn", detail: "Re-reading after sending to confirm the value." },
  applied: { label: "Done", tone: "done", detail: "Sent and confirmed the same value by re-reading." },
  held: { label: "On hold", tone: "deadline", detail: "Not sent because permissions, mapping or the preview changed. A new preview is needed." },
  retry_wait: { label: "Waiting to retry", tone: "unverified", detail: "Waiting on Notion’s rate limit. The value is kept." },
  unknown: { label: "Result unknown", tone: "danger", detail: "The result after sending is unknown. It isn’t resent automatically; it’s only re-read to confirm." },
  conflict: { label: "Conflict · on hold", tone: "deadline", detail: "Notion changed after the preview. Choose in Conflicts." },
  cancelled: { label: "Cancelled", tone: "neutral", detail: "Not sent. The record is kept." },
});

/** Safe error codes from the contracts → user sentence. Raw upstream text is never shown. */
export const NOTION_ERRORS = Object.freeze({
  unauthenticated: "Your trial-site session expired. Sign in again, then check the connection.",
  api_forbidden: "Trial-site API access was denied. Check the signed-in user and server permissions.",
  invalid_api_response: "Got HTML or an invalid response instead of the Notion API. Check the page/API deployment.",
  server_error: "Notion API server error. Targets are unconfirmed; nothing was read or written.",
  request_failed: "Couldn’t check the Notion connection. The target count isn’t assumed to be 0.",
  permission_error: "Notion denied access. Check that this target has the connection added in Notion and, for writes, 'Update content' is on. Writes aren’t sent meanwhile.",
  needs_remap: "A mapped property disappeared or its type/options changed. Writes to it are paused; other properties keep being read.",
  version_conflict: "It changed elsewhere first. Reload and check again.",
  preview_expired: "The preview expired (10 min). Create a new one.",
  preview_invalidated: "Permissions, mapping or values changed after the preview. A new preview is needed.",
  idempotency_conflict: "A different change arrived with the same request ID. Nothing was sent.",
  busy: "Another job for this target is running. Try again when it finishes.",
  lease_lost: "Stopped after timing out. Not counted as success.",
  rate_limited: "Hit Notion’s rate limit. It retries after the stated time.",
  temporary_error: "Notion didn’t respond for now. Showing the saved copy.",
  write_unknown: "The send result is unknown. It isn’t resent; it’s re-read to confirm.",
  schema_error: "Notion’s data structure isn’t as expected. Check the property mapping.",
  storage_unavailable: "App storage is unavailable. Not counted as success.",
  not_found: "Target not found. It may be unshared or in Notion’s trash.",
  notion_http_400: "Notion rejected the list request format. The server request contract needs checking.",
  notion_http_401: "The Notion server didn’t accept the stored credential. Check the setup state only — never expose the value.",
  notion_http_403: "The Notion server refused the data-source read. Check this target’s sharing and read permission.",
  notion_http_404: "The approved data source wasn’t found or isn’t accessible on the Notion server. Check the target setup.",
  notion_http_406: "Over Notion’s query limit. Narrow the list or reduce requests.",
  notion_http_409: "Notion returned a conflict while listing. Check again shortly.",
  notion_http_429: "Reached Notion’s rate limit. Wait a moment, then try again.",
  notion_http_500: "A temporary Notion server error occurred. Saved connections are kept.",
  notion_http_503: "The Notion server is temporarily unavailable. Saved connections are kept.",
  notion_http_504: "Listing from Notion timed out. Try the list again.",
  notion_http_529: "The Notion server is overloaded. Wait a moment, then try again.",
  invalid_state: "That can’t be done in the current state. Please reload.",
  live_approval_required: "Real Notion reads and applies need the connection to be approved. For now only registration and history work.",
  not_configured: "Notion isn’t set up.",
  confirmation_required: "Confirmation needed. Check the details and press again.",
  unverified: "This target hasn’t passed a read check. Run the read check first.",
  read_failed: "Couldn’t read from Notion. Saved values didn’t change.",
  read_limit: "More than one read can handle. This read wasn’t committed; running it again starts over.",
  request_blocked: "Notion blocked the request. It won’t retry automatically.",
  invalid_contract: "Invalid input. Check the ID and values.",
  invalid_reference: "Item to link not found. Check the ID.",
  unsupported_entity: "This target type isn’t supported.",
  duplicate_id: "This target is already registered.",
  origin_rejected: "Rejected because the request didn’t come from this page.",
  route_missing: "This app version doesn’t have the Notion connection API yet.",
});

export function describeNotionError(code) {
  return NOTION_ERRORS[code] ?? "Couldn’t complete the request. Saved values didn’t change.";
}

/** Scheduled read (N-4). Off by default; never sends pending writes. */
export const SCHEDULE_STATE = Object.freeze({
  off: { label: "Off (default)", tone: "neutral" },
  waiting_config: { label: "Waiting for setup", tone: "neutral" },
  waiting: { label: "Waiting", tone: "neutral" },
  reading: { label: "Reading", tone: "learn" },
  paused: { label: "Paused for the free quota", tone: "unverified" },
});

/** Existing Quest read failure codes (lib/notion) → short label. */
const QUEST_FAILURE = { permission_error: "Insufficient permission", schema_error: "Structure mismatch", timeout: "Temporary error", error: "Read failed" };

/**
 * Real page model, built only from values the app already stores. Targets/mappings/outbox stay empty until BE-8 HTTP exists.
 * @param {{ configured: boolean, observed: null | { available: boolean, status: string, lastStoredAt: string|null, lastAttemptAt: string|null, lastFailure: string|null }, observeFailed?: boolean }} input
 */
export function buildNotionSettingsModel({ configured, observed, observeFailed = false }) {
  const questRead = observed && observed.available
    ? { lastAttemptAt: observed.lastAttemptAt, lastSuccessAt: observed.lastStoredAt, failure: observed.lastFailure ? (QUEST_FAILURE[observed.lastFailure] ?? "Read failed") : null }
    : null;
  return {
    source: "live",
    connection: {
      state: configured ? "configured" : "not_configured",
      capabilities: configured ? "Read content" : "Unchecked",
      capabilitiesNote: configured ? "Existing Quest read connection (D-010). Writes not approved yet" : "",
      questRead,
      storeError: observeFailed,
    },
    read: { lastAttemptAt: questRead?.lastAttemptAt ?? null, lastSuccessAt: questRead?.lastSuccessAt ?? null },
    write: { lastAttemptAt: null, lastSuccessAt: null },
    schedule: { state: "waiting_config", enabled: false, intervalMinutes: 15, lastAttemptAt: null, lastSuccessAt: null, usage: null, freeVerified: false },
    targets: [],
    mappings: {},
    statusOptions: {},
    outbox: null,
    conflicts: [],
    errors: [],
  };
}

// ---------------------------------------------------------------------------------------------
// HTTP source for the confirmed BE-8 app API (docs/contracts/notion-app-api.md, Codex 2026-10-06).
// Only contract URLs are used. Only a JSON 404 on GET /connection is classified as an absent route.
// Mock transport is never shown as a real connection.

const FIELD_LABEL = { status: "Status", next_action: "Next action", planned_on: "App planned date" };
const STATUS_APP = { active: "Active", paused: "Paused", completed: "Completed" };

export class NotionApiError extends Error {
  constructor(code, status) { super(code); this.code = code; this.status = status; }
}

/** @param {{ fetchImpl?: typeof fetch, base?: string }} [options] */
export function createNotionHttpSource({ fetchImpl = globalThis.fetch, base = "/api/notion" } = {}) {
  const call = async (method, path, body) => {
    const response = await fetchImpl(`${base}${path}`, {
      method, cache: "no-store", credentials: "same-origin",
      headers: body === undefined ? { accept: "application/json" } : { accept: "application/json", "content-type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const contentType = response.headers?.get?.("content-type")?.toLowerCase() ?? "";
    if (!contentType.includes("application/json") && !contentType.includes("+json")) {
      throw new NotionApiError("invalid_api_response", response.status);
    }
    let payload;
    try { payload = await response.json(); } catch { throw new NotionApiError("invalid_api_response", response.status); }
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) throw new NotionApiError("invalid_api_response", response.status);
    if (!response.ok || payload.ok !== true) {
      const code = response.status === 404 && method === "GET" && path === "/connection" && (!payload.code || payload.code === "not_found") ? "route_missing"
        : typeof payload.code === "string" ? payload.code
        : response.status === 401 ? "unauthenticated"
          : response.status === 403 ? "permission_error"
            : response.status >= 500 ? "server_error" : "request_failed";
      throw new NotionApiError(code, response.status);
    }
    return payload;
  };
  return {
    /** Loads connection, targets, outbox and conflicts. Returns null when the API route is not deployed. */
    async load() {
      let connection;
      try { connection = await call("GET", "/connection"); } catch (error) {
        if (error instanceof NotionApiError && error.status === 404) return null;
        throw error;
      }
      const [targets, outbox, conflicts] = await Promise.all([call("GET", "/targets"), call("GET", "/outbox"), call("GET", "/conflicts")]);
      const mappings = {};
      const links = {};
      await Promise.all(targets.items.filter(t => t.status !== "removed").map(async t => {
        const id = encodeURIComponent(t.id);
        const [m, l] = await Promise.all([call("GET", `/targets/${id}/mappings`), call("GET", `/targets/${id}/links`)]);
        mappings[t.id] = m;
        links[t.id] = l.items ?? [];
      }));
      return mapApiToModel({ connection, targets: targets.items, outbox, conflicts: conflicts.items, mappings, links });
    },
    registerTarget: (objectId, objectType) => call("POST", "/targets", { objectId, objectType }),
    removeTarget: (id, expectedVersion) => call("DELETE", `/targets/${encodeURIComponent(id)}`, { expectedVersion }),
    verifyTarget: (id, expectedVersion) => call("POST", `/targets/${encodeURIComponent(id)}/verify`, { expectedVersion, confirmed: true }),
    setMapping: (id, input) => call("PUT", `/targets/${encodeURIComponent(id)}/mappings`, { ...input, confirmed: true }),
    /** Pages inside a verified data source target (title from server catalog). Candidates only — never a link by name. */
    listItems: (id, cursor) => call("GET", `/targets/${encodeURIComponent(id)}/items${cursor ? `?cursor=${encodeURIComponent(cursor)}` : ""}`),
    /** Project ↔ Notion page link (contract: create + list only; no change/delete endpoint). */
    linkProject: (id, { expectedVersion, projectId, pageId }) => call("POST", `/targets/${encodeURIComponent(id)}/links`, { expectedVersion, projectId, pageId, confirmed: true }),
    /** Read-only project link lookup for execution screens: projectId → { targetId, pageId, readState }. Null when the API is absent. */
    async projectLinks() {
      let targets;
      try { targets = await call("GET", "/targets"); } catch (error) {
        if (error instanceof NotionApiError && (error.status === 404 || error.status === 401)) return null;
        throw error;
      }
      const byProject = {};
      await Promise.all(targets.items.filter(t => t.status !== "removed").map(async t => {
        const l = await call("GET", `/targets/${encodeURIComponent(t.id)}/links`);
        for (const link of l.items ?? []) byProject[link.project_id ?? link.projectId] = { targetId: t.id, pageId: link.page_id ?? link.pageId, readState: t.readState ?? "unverified", evidence: link.source ?? t.source ?? "unverified" };
      }));
      return byProject;
    },
    pull: (id, expectedVersion) => call("POST", `/targets/${encodeURIComponent(id)}/pull`, { expectedVersion }),
    preview: (ids, expectedVersions) => call("POST", "/outbox/preview", { ids, expectedVersions }),
    apply: ({ previewId, previewVersion, ids, expectedVersions, requestKey }) => call("POST", "/outbox/apply", { previewId, previewVersion, ids, expectedVersions, requestKey }),
    cancel: (id, expectedVersion) => call("POST", `/outbox/${encodeURIComponent(id)}/cancel`, { expectedVersion }),
    retry: (id, expectedVersion) => call("POST", `/outbox/${encodeURIComponent(id)}/retry`, { expectedVersion }),
    resolve: (id, expectedVersion, choice) => call("POST", `/conflicts/${encodeURIComponent(id)}/resolve`, { expectedVersion, choice, confirmed: true }),
  };
}

const show = value => value === null || value === undefined ? "Empty" : typeof value === "string" ? (STATUS_APP[value] ?? value) : JSON.stringify(value);
const shortId = value => `${String(value).slice(0, 8)}…`;

/** Contract responses → settings view model. Pure; unit-tested with contract-shaped data. */
export function mapApiToModel({ connection, targets, outbox, conflicts, mappings, links = {} }) {
  const transport = connection.transport;
  const writeFields = connection.writeFields ?? [];
  const active = targets.filter(t => t.status !== "removed");
  const lastRead = active.map(t => t.lastReadAt).filter(Boolean).sort().at(-1) ?? null;
  // The API has no write timestamps; real writes are known only from outbox entries applied and re-read from Notion.
  const confirmedWrites = (outbox.items ?? []).filter(item => item.state === "applied" && item.verificationBasis === "notion_requery" && item.source === "notion_remote");
  const model = {
    source: "live",
    connection: {
      state: transport === "disabled" ? "not_configured" : "configured",
      transport,
      capabilities: transport === "live" ? (writeFields.length ? "Read content · write allowed properties" : "Read content") : transport === "mock" ? "Mock (not real Notion)" : "Server not set up",
      capabilitiesNote: transport === "disabled" ? "The server’s Notion setup (approval flag, token, allow list) isn’t there yet. Only registration and history work; reads and applies open after setup." : writeFields.length ? `Writes allowed: ${writeFields.map(f => FIELD_LABEL[f] ?? f).join(", ")}` : "No writable properties",
      questRead: null,
      storeError: false,
    },
    read: { lastAttemptAt: lastRead, lastSuccessAt: active.some(t => t.readState !== "unverified") ? lastRead : null },
    write: { lastAttemptAt: null, lastSuccessAt: null, confirmed: confirmedWrites.length },
    schedule: { state: connection.scheduledRead?.state === "off" ? "off" : "waiting_config", enabled: false, intervalMinutes: 15, lastAttemptAt: null, lastSuccessAt: null, usage: null, freeVerified: connection.scheduledRead?.support === "verified" },
    targets: targets.map(t => {
      const verified = t.readState === "mock_verified" || t.readState === "live_verified";
      const canWrite = t.object_type === "data_source" && writeFields.length > 0 && transport === "live";
      return {
        id: t.id, version: t.version, name: `${t.object_type === "data_source" ? "Data source" : "Page"} ${shortId(t.object_id)}`,
        objectType: t.object_type, appLink: t.object_type === "data_source" ? "Projects (per item)" : "Read-only page",
        access: !verified ? "unverified" : canWrite ? "limited_write" : "read",
        status: t.status === "removed" ? "removed" : !verified ? "unverified" : canWrite ? "write_unverified" : "read_ok",
        read: { lastAttemptAt: t.lastReadAt ?? null, lastSuccessAt: verified ? t.lastReadAt ?? null : null },
        write: canWrite ? { lastAttemptAt: null, lastSuccessAt: null, confirmed: confirmedWrites.filter(item => item.targetId === t.id).length } : undefined,
        note: t.readState === "mock_verified" ? "Confirmed by a mock read only. Not a real Notion connection." : verified ? undefined : "Registered only. It isn’t shown as a source elsewhere until a read check passes.",
        objectId: t.object_id, readState: t.readState ?? "unverified", evidence: t.source ?? "unverified",
      };
    }),
    mappings: Object.fromEntries(Object.entries(mappings).map(([targetId, m]) => [targetId, mapMappings(m, writeFields)])),
    statusOptions: Object.fromEntries(Object.entries(mappings).map(([targetId, m]) => [targetId, mapStatusOptions(m)])),
    editors: Object.fromEntries(Object.entries(mappings).map(([targetId, m]) => [targetId, mapEditor(m)])),
    links: Object.fromEntries(Object.entries(links).map(([targetId, items]) => [targetId, items.map(l => ({ id: l.id, projectId: l.project_id ?? l.projectId, pageId: l.page_id ?? l.pageId, version: l.version ?? null, evidence: l.source ?? "unverified" }))])),
    approval: { readApproved: transport !== "disabled", liveApproved: Boolean(connection.liveApproved) },
    outbox: { stage: "list", repositoryVersion: outbox.repositoryVersion, items: (outbox.items ?? []).map(item => mapOutboxItem(item)) },
    conflicts: conflicts.filter(c => c.state === "conflict").map(c => {
      const fields = Object.keys(c.desired ?? {});
      const each = source => fields.map(f => fields.length > 1 ? `${FIELD_LABEL[f] ?? f}: ${show(source?.[f])}` : show(source?.[f])).join(" · ");
      return { id: c.id, version: c.version, item: `Item ${shortId(c.itemId)}`, property: fields.map(f => FIELD_LABEL[f] ?? f).join(" · "), base: { value: each(c.base), at: null }, app: { value: each(c.desired), at: null }, notion: { value: c.notion ? each(c.notion) : "No last read value", at: null } };
    }),
    errors: [],
  };
  return model;
}

function mapOutboxItem(item) {
  const fields = Object.keys(item.desired ?? {});
  return {
    id: item.id, version: item.version, item: `Item ${shortId(item.itemId)}`, property: fields.map(f => FIELD_LABEL[f] ?? f).join(" · "),
    origin: item.source === "local_fixture" ? "Mock record" : "Edited in app", before: fields.map(f => show(item.base?.[f])).join(" · "), after: fields.map(f => show(item.desired?.[f])).join(" · "),
    state: item.state in OUTBOX_STATE ? item.state : "held",
    meta: item.state === "retry_wait" && item.nextAttemptAt ? `${new Date(item.nextAttemptAt).toLocaleTimeString("en-GB", { timeZone: "Asia/Seoul", hour: "2-digit", minute: "2-digit", hour12: false })} — can retry after this · value kept` : item.state === "held" && item.reason ? `${OUTBOX_STATE.held.detail} (reason: ${item.reason})` : undefined,
  };
}

function mapMappings(response, writeFields) {
  const catalog = response.catalog ?? {};
  const byField = Object.fromEntries((response.items ?? []).map(m => [m.app_field, m]));
  return ["status", "next_action", "planned_on"].map(field => {
    const m = byField[field];
    const prop = m ? catalog[m.property_id] : null;
    const optionCount = m?.options ? Object.keys(m.options).length : 0;
    const needsRemap = field === "status" && m && optionCount === 0;
    return {
      field, appField: FIELD_LABEL[field], property: m ? (prop?.name ?? shortId(m.property_id)) : null, propertyType: m?.notion_type ?? null,
      options: field === "status" ? (m ? (optionCount < 3 ? `${optionCount}/3 mapped · unmapped statuses aren’t written` : "3/3 mapped") : "Not mapped") : field === "next_action" ? "— (up to 2000 characters)" : "— (date)",
      direction: m ? (writeFields.includes(field) ? "both" : "in") : "none",
      writable: Boolean(m && m.confirmed && writeFields.includes(field)), writeOn: Boolean(m && writeFields.includes(field)),
      lockLabel: m ? (writeFields.includes(field) ? undefined : "Outside server write scope") : "Not mapped",
      state: needsRemap ? "needs_remap" : "ok",
    };
  });
}

function mapStatusOptions(response) {
  const m = (response.items ?? []).find(item => item.app_field === "status");
  if (!m) return [];
  const options = response.catalog?.[m.property_id]?.options ?? [];
  return Object.entries(STATUS_APP).map(([key, label]) => ({ app: label, notion: options.find(o => o.id === m.options?.[key])?.name ?? null }));
}

const FIELD_TYPE = { status: "status", next_action: "rich_text", planned_on: "date" };

/** Mapping editor data: only server catalog properties of the matching type; suggestions stay unconfirmed drafts. */
function mapEditor(response) {
  const catalog = response.catalog ?? {};
  const current = Object.fromEntries((response.items ?? []).map(m => [m.app_field, { propertyId: m.property_id, options: m.options ?? {}, confirmed: Boolean(m.confirmed) }]));
  const suggested = Object.fromEntries((response.suggestedMappings ?? []).map(d => [d.field, { propertyId: d.propertyId, options: d.options ?? {} }]));
  return {
    targetVersion: response.targetVersion, mappingRevision: response.mappingRevision ?? 0, catalogEmpty: Object.keys(catalog).length === 0,
    fields: Object.entries(FIELD_TYPE).map(([field, type]) => ({
      field, label: FIELD_LABEL[field], type,
      properties: Object.entries(catalog).filter(([, p]) => p.type === type).map(([id, p]) => ({ id, name: p.name ?? id, options: (p.options ?? []).map(o => ({ id: o.id, name: o.name ?? o.id })) })),
      current: current[field] ?? null, suggested: suggested[field] ?? null,
    })),
  };
}

export const APP_STATUS_VALUES = Object.freeze([["active", "Active"], ["paused", "Paused"], ["completed", "Completed"]]);

/** Original Notion page URL from a page UUID (display link only; no API call). */
export function notionPageUrl(pageId) {
  return typeof pageId === "string" && /^[0-9a-f-]{32,36}$/i.test(pageId) ? `https://www.notion.so/${pageId.replaceAll("-", "")}` : null;
}

/** Why a project link cannot be created yet, from server state only. Null when creation is allowed. */
export function linkBlockReason({ target, approval, mappingCount }) {
  if (!target || target.status === "removed") return "This target is disconnected.";
  if (target.objectType !== "data_source") return "Page targets are read only. Projects can be linked only to database (data source) targets.";
  if (!approval?.readApproved) return "Available after the real connection is approved; the server must read the Notion item before saving a link.";
  if (target.readState === "unverified") return "Run this target’s read check first.";
  if (!mappingCount) return "At least one confirmed property mapping is needed to link.";
  return null;
}
