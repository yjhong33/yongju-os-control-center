// Notion settings integration point (설정 · 연결, REDESIGN-002 D8·M7).
// One place that turns backend state into the settings view model. Vocabulary follows the BE-8 contracts:
//   docs/contracts/notion-local-contract.md, notion-local-persistence.md (Codex be-8-local-persistence).
// The HTTP source below follows the confirmed app API (docs/contracts/notion-app-api.md). The settings UI must
// distinguish an absent route from authentication, response-format, server, and empty-target states.

export const NOTION_BACKEND = Object.freeze({
  available: false,
  pendingLabel: "연동 준비 중",
  reason: "Notion 연결 상태를 확인하지 못했습니다. API 응답과 로그인 상태를 확인해 주세요.",
});

/** Target permission as the user sees it. `unverified` = never confirmed by a successful read/write. */
export const ACCESS = Object.freeze({
  read: { label: "읽기 전용", tone: "neutral" },
  limited_write: { label: "제한적 쓰기", tone: "primary" },
  unverified: { label: "권한 미확인", tone: "unverified" },
});

export const TARGET_STATUS = Object.freeze({
  unverified: { label: "확인 전", tone: "neutral" },
  reading: { label: "읽는 중", tone: "learn" },
  read_ok: { label: "읽기 성공", tone: "done" },
  write_ok: { label: "제한적 쓰기 · 성공", tone: "done" },
  write_unverified: { label: "제한적 쓰기 · 쓰기 미확인", tone: "learn" },
  needs_remap: { label: "속성 매핑 필요", tone: "unverified" },
  permission_error: { label: "권한 부족", tone: "danger" },
  read_failed: { label: "읽기 실패", tone: "danger" },
  removed: { label: "연결 해제됨 · 기록 보존", tone: "neutral" },
});

/** Outbox item states (notion-local-persistence.md "persistent outbox"). */
export const OUTBOX_STATE = Object.freeze({
  pending: { label: "수동 적용 대기", tone: "neutral", detail: "아직 보내지 않았습니다." },
  previewed: { label: "적용 가능", tone: "learn", detail: "미리보기에서 Notion 현재 값이 기준 값과 같습니다." },
  applying: { label: "적용 중", tone: "learn", detail: "쓰기 직전에 다시 읽고 보내는 중입니다." },
  verifying: { label: "확인 중", tone: "learn", detail: "보낸 뒤 다시 읽어 값을 확인하는 중입니다." },
  applied: { label: "성공", tone: "done", detail: "보낸 뒤 다시 읽어 같은 값을 확인했습니다." },
  held: { label: "보류", tone: "deadline", detail: "권한·매핑·미리보기가 바뀌어 보내지 않았습니다. 새 미리보기가 필요합니다." },
  retry_wait: { label: "재시도 대기", tone: "unverified", detail: "Notion 요청 한도로 기다리는 중입니다. 값은 보관합니다." },
  unknown: { label: "결과 확인 필요", tone: "danger", detail: "보낸 뒤 결과를 알 수 없습니다. 자동으로 다시 보내지 않고, 다시 읽어 확인만 합니다." },
  conflict: { label: "충돌 · 보류", tone: "deadline", detail: "미리보기 이후 Notion 값이 바뀌었습니다. 충돌에서 선택하세요." },
  cancelled: { label: "취소됨", tone: "neutral", detail: "보내지 않았습니다. 기록은 보존합니다." },
});

/** Safe error codes from the contracts → user sentence. Raw upstream text is never shown. */
export const NOTION_ERRORS = Object.freeze({
  unauthenticated: "시험 사이트 로그인이 만료됐습니다. 다시 로그인한 뒤 연결 상태를 확인해 주세요.",
  api_forbidden: "시험 사이트 API 접근이 거부됐습니다. 로그인 사용자와 서버 권한 설정을 확인해 주세요.",
  invalid_api_response: "Notion API 대신 HTML 또는 잘못된 응답을 받았습니다. 화면·API 배포 구성을 확인해야 합니다.",
  server_error: "Notion API 서버 오류입니다. 연결 대상은 확인되지 않았고 읽기·쓰기를 수행하지 않았습니다.",
  request_failed: "Notion 연결 상태를 확인하지 못했습니다. 대상 수를 0개로 단정하지 않았습니다.",
  permission_error: "Notion이 접근을 거부했습니다. Notion에서 이 대상에 연결을 추가했는지, 쓰기라면 '내용 수정' 기능을 켰는지 확인해 주세요. 그동안 쓰기는 보내지 않습니다.",
  needs_remap: "매핑한 속성이 사라졌거나 형식·선택지가 바뀌었습니다. 해당 속성의 쓰기를 멈췄고 다른 속성은 계속 읽습니다.",
  version_conflict: "다른 곳에서 먼저 바뀌었습니다. 새로 불러온 뒤 다시 확인해 주세요.",
  preview_expired: "미리보기가 만료되었습니다(10분). 새 미리보기를 만들어 주세요.",
  preview_invalidated: "미리보기 이후 권한·매핑·값이 바뀌었습니다. 새 미리보기가 필요합니다.",
  idempotency_conflict: "같은 요청 번호로 다른 내용이 들어왔습니다. 보내지 않았습니다.",
  busy: "같은 대상의 다른 작업이 진행 중입니다. 끝난 뒤 다시 시도해 주세요.",
  lease_lost: "작업 시간이 지나 중단했습니다. 성공으로 처리하지 않았습니다.",
  rate_limited: "Notion 요청 한도에 걸렸습니다. 안내된 시각 이후 다시 시도합니다.",
  temporary_error: "Notion이 일시적으로 응답하지 않았습니다. 저장본을 보여 줍니다.",
  write_unknown: "보낸 결과를 알 수 없습니다. 다시 보내지 않고 다시 읽어 확인합니다.",
  schema_error: "Notion 데이터 구조가 예상과 다릅니다. 속성 매핑을 확인해 주세요.",
  storage_unavailable: "앱 저장소를 사용할 수 없습니다. 성공으로 처리하지 않았습니다.",
  not_found: "대상을 찾을 수 없습니다. Notion에서 공유가 해제됐거나 휴지통으로 이동했을 수 있습니다.",
  notion_http_400: "Notion이 목록 요청 형식을 거부했습니다. 서버 요청 계약을 확인해야 합니다.",
  notion_http_401: "Notion 서버가 저장된 연결 자격증명을 인증하지 않았습니다. 값은 노출하지 않고 설정 상태만 확인해야 합니다.",
  notion_http_403: "Notion 서버가 데이터 소스 조회를 거부했습니다. 해당 대상의 읽기 공유·권한을 확인해야 합니다.",
  notion_http_404: "Notion 서버에서 승인 데이터 소스를 찾지 못했거나 접근할 수 없습니다. 대상 설정을 확인해야 합니다.",
  notion_http_406: "Notion 조회 한도를 넘었습니다. 목록 범위나 요청량을 줄여야 합니다.",
  notion_http_409: "Notion 목록 조회 중 충돌 응답이 왔습니다. 잠시 뒤 다시 확인해야 합니다.",
  notion_http_429: "Notion 요청 한도에 도달했습니다. 잠시 기다린 뒤 다시 시도해 주세요.",
  notion_http_500: "Notion 서버에 일시 오류가 발생했습니다. 저장된 연결은 유지됩니다.",
  notion_http_503: "Notion 서버를 일시적으로 사용할 수 없습니다. 저장된 연결은 유지됩니다.",
  notion_http_504: "Notion 목록 조회가 시간 초과됐습니다. 목록을 다시 시도해 주세요.",
  notion_http_529: "Notion 서버가 일시적으로 과부하 상태입니다. 잠시 기다린 뒤 다시 시도해 주세요.",
  invalid_state: "지금 상태에서는 할 수 없는 동작입니다. 새로 불러와 주세요.",
  live_approval_required: "실제 Notion 읽기·적용은 연결 승인 후 가능합니다. 지금은 대상 등록과 기록 조회만 됩니다.",
  not_configured: "Notion 연결이 설정되지 않았습니다.",
  confirmation_required: "확인이 필요합니다. 내용을 확인한 뒤 다시 눌러 주세요.",
  unverified: "읽기 확인 전인 대상입니다. 먼저 읽기 확인을 해 주세요.",
  read_failed: "Notion에서 읽지 못했습니다. 저장된 값은 바뀌지 않았습니다.",
  read_limit: "한 번에 읽을 수 있는 양을 넘었습니다. 이번 읽기는 확정하지 않았고, 다시 실행하면 처음부터 다시 확인합니다.",
  request_blocked: "Notion이 요청을 차단했습니다. 자동으로 다시 시도하지 않습니다.",
  invalid_contract: "입력 형식이 올바르지 않습니다. ID와 값을 확인해 주세요.",
  invalid_reference: "연결할 항목을 찾을 수 없습니다. ID를 확인해 주세요.",
  unsupported_entity: "이 종류의 대상은 지원하지 않습니다.",
  duplicate_id: "이미 등록된 대상입니다.",
  origin_rejected: "이 페이지에서 보낸 요청이 아니어서 거부했습니다.",
  route_missing: "Notion 연결 API가 이 앱 버전에 아직 없습니다.",
});

export function describeNotionError(code) {
  return NOTION_ERRORS[code] ?? "요청을 처리하지 못했습니다. 저장된 값은 바뀌지 않았습니다.";
}

/** Scheduled read (N-4). Off by default; never sends pending writes. */
export const SCHEDULE_STATE = Object.freeze({
  off: { label: "꺼짐 (기본)", tone: "neutral" },
  waiting_config: { label: "설정 대기", tone: "neutral" },
  waiting: { label: "대기", tone: "neutral" },
  reading: { label: "읽는 중", tone: "learn" },
  paused: { label: "무료 한도로 일시 중지", tone: "unverified" },
});

/** Existing Quest read failure codes (lib/notion) → short label. */
const QUEST_FAILURE = { permission_error: "권한 부족", schema_error: "구조 불일치", timeout: "일시 오류", error: "읽기 실패" };

/**
 * Real page model, built only from values the app already stores. Targets/mappings/outbox stay empty until BE-8 HTTP exists.
 * @param {{ configured: boolean, observed: null | { available: boolean, status: string, lastStoredAt: string|null, lastAttemptAt: string|null, lastFailure: string|null }, observeFailed?: boolean }} input
 */
export function buildNotionSettingsModel({ configured, observed, observeFailed = false }) {
  const questRead = observed && observed.available
    ? { lastAttemptAt: observed.lastAttemptAt, lastSuccessAt: observed.lastStoredAt, failure: observed.lastFailure ? (QUEST_FAILURE[observed.lastFailure] ?? "읽기 실패") : null }
    : null;
  return {
    source: "live",
    connection: {
      state: configured ? "configured" : "not_configured",
      capabilities: configured ? "내용 읽기" : "확인 전",
      capabilitiesNote: configured ? "기존 Quest 읽기 연결(D-010). 쓰기 기능은 승인 전" : "",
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

const FIELD_LABEL = { status: "상태", next_action: "다음 행동", planned_on: "앱 실행 예정일" };
const STATUS_APP = { active: "진행 중", paused: "일시 중지", completed: "완료" };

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

const show = value => value === null || value === undefined ? "비어 있음" : typeof value === "string" ? (STATUS_APP[value] ?? value) : JSON.stringify(value);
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
      capabilities: transport === "live" ? (writeFields.length ? "내용 읽기 · 허용 속성 쓰기" : "내용 읽기") : transport === "mock" ? "모의 연결 (실제 Notion 아님)" : "서버 연결 설정 전",
      capabilitiesNote: transport === "disabled" ? "서버의 Notion 연결 설정(승인 플래그·토큰·허용 목록)이 아직 없습니다. 대상 등록·기록 조회만 가능하고, 읽기·적용은 설정 후 열립니다." : writeFields.length ? `쓰기 허용: ${writeFields.map(f => FIELD_LABEL[f] ?? f).join(", ")}` : "쓰기 허용 속성 없음",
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
        id: t.id, version: t.version, name: `${t.object_type === "data_source" ? "데이터 소스" : "페이지"} ${shortId(t.object_id)}`,
        objectType: t.object_type, appLink: t.object_type === "data_source" ? "프로젝트 (항목별)" : "읽기 전용 페이지",
        access: !verified ? "unverified" : canWrite ? "limited_write" : "read",
        status: t.status === "removed" ? "removed" : !verified ? "unverified" : canWrite ? "write_unverified" : "read_ok",
        read: { lastAttemptAt: t.lastReadAt ?? null, lastSuccessAt: verified ? t.lastReadAt ?? null : null },
        write: canWrite ? { lastAttemptAt: null, lastSuccessAt: null, confirmed: confirmedWrites.filter(item => item.targetId === t.id).length } : undefined,
        note: t.readState === "mock_verified" ? "모의 읽기로만 확인했습니다. 실제 Notion 연결이 아닙니다." : verified ? undefined : "등록만 했습니다. 읽기 확인 전에는 다른 화면에 출처로 표시하지 않습니다.",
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
      return { id: c.id, version: c.version, item: `항목 ${shortId(c.itemId)}`, property: fields.map(f => FIELD_LABEL[f] ?? f).join(" · "), base: { value: each(c.base), at: null }, app: { value: each(c.desired), at: null }, notion: { value: c.notion ? each(c.notion) : "마지막 조회값 없음", at: null } };
    }),
    errors: [],
  };
  return model;
}

function mapOutboxItem(item) {
  const fields = Object.keys(item.desired ?? {});
  return {
    id: item.id, version: item.version, item: `항목 ${shortId(item.itemId)}`, property: fields.map(f => FIELD_LABEL[f] ?? f).join(" · "),
    origin: item.source === "local_fixture" ? "모의 기록" : "앱에서 수정", before: fields.map(f => show(item.base?.[f])).join(" · "), after: fields.map(f => show(item.desired?.[f])).join(" · "),
    state: item.state in OUTBOX_STATE ? item.state : "held",
    meta: item.state === "retry_wait" && item.nextAttemptAt ? `${new Date(item.nextAttemptAt).toLocaleTimeString("ko-KR", { timeZone: "Asia/Seoul", hour: "2-digit", minute: "2-digit", hour12: false })} 이후 다시 시도할 수 있습니다 · 값 보관` : item.state === "held" && item.reason ? `${OUTBOX_STATE.held.detail} (사유: ${item.reason})` : undefined,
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
      options: field === "status" ? (m ? (optionCount < 3 ? `${optionCount}/3 대응 · 대응 없는 상태값은 쓰지 않음` : "3/3 대응 확인") : "매핑 전") : field === "next_action" ? "— (최대 2000자)" : "— (날짜)",
      direction: m ? (writeFields.includes(field) ? "both" : "in") : "none",
      writable: Boolean(m && m.confirmed && writeFields.includes(field)), writeOn: Boolean(m && writeFields.includes(field)),
      lockLabel: m ? (writeFields.includes(field) ? undefined : "서버 쓰기 허용 범위 밖") : "매핑 전",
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

export const APP_STATUS_VALUES = Object.freeze([["active", "진행 중"], ["paused", "일시 중지"], ["completed", "완료"]]);

/** Original Notion page URL from a page UUID (display link only; no API call). */
export function notionPageUrl(pageId) {
  return typeof pageId === "string" && /^[0-9a-f-]{32,36}$/i.test(pageId) ? `https://www.notion.so/${pageId.replaceAll("-", "")}` : null;
}

/** Why a project link cannot be created yet, from server state only. Null when creation is allowed. */
export function linkBlockReason({ target, approval, mappingCount }) {
  if (!target || target.status === "removed") return "연결 해제된 대상입니다.";
  if (target.objectType !== "data_source") return "페이지 대상은 읽기만 지원합니다. 프로젝트 연결은 데이터베이스(data source) 대상에서만 가능합니다.";
  if (!approval?.readApproved) return "실제 연결 승인 후 가능합니다. 서버가 Notion 항목을 읽어 확인해야 연결을 저장할 수 있습니다.";
  if (target.readState === "unverified") return "먼저 이 대상의 읽기 확인을 마쳐야 합니다.";
  if (!mappingCount) return "확인된 속성 매핑이 하나 이상 있어야 연결할 수 있습니다.";
  return null;
}
