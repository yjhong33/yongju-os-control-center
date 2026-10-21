import { deriveRecoveryCheck } from "./recovery-check.mjs";

const NOTION_VERSION = "2026-03-11";
const CORE_QUEST_NUMBERS = [20, 14, 8];
const SUCCESS_CACHE_TTL_MS = 30_000;
const FALLBACK_RETENTION_MS = 24 * 60 * 60 * 1000;
const RETRY_DELAY_MS = 250;
const REQUIRED_PROPERTIES = [
  "Quest ID",
  "Quest",
  "Status",
  "Priority",
  "Owner",
  "Next Quest",
  "Evidence",
  "Updated",
];

const successCache = new Map();
const inFlightRequests = new Map();

export async function readNotionSnapshot({
  token,
  dataSourceId,
  fallback,
  fetchImpl = fetch,
  timeoutMs = 5000,
  now = () => new Date().toISOString(),
  sleepImpl = (delayMs) => new Promise((resolve) => setTimeout(resolve, delayMs)),
  successCacheTtlMs = SUCCESS_CACHE_TTL_MS,
  fallbackRetentionMs = FALLBACK_RETENTION_MS,
  persistence,
}) {
  const checkedAt = now();
  const cacheKey = String(dataSourceId).trim();
  const cachedSuccess = successCache.get(cacheKey);

  if (cachedSuccess && ageMs(checkedAt, cachedSuccess.connection.lastSuccessAt) <= successCacheTtlMs) {
    return cachedSuccess;
  }

  if (inFlightRequests.has(cacheKey)) {
    return inFlightRequests.get(cacheKey);
  }

  const request = executeReadWithPersistence({
    token,
    dataSourceId: cacheKey,
    fallback,
    memoryFallback: cachedSuccess,
    fetchImpl,
    timeoutMs,
    checkedAt,
    sleepImpl,
    fallbackRetentionMs,
    persistence,
  });
  inFlightRequests.set(cacheKey, request);

  try {
    const snapshot = await request;
    if (snapshot.source === "notion_live" && ["connected", "empty"].includes(snapshot.connection.status)) {
      successCache.set(cacheKey, snapshot);
    }
    return snapshot;
  } finally {
    if (inFlightRequests.get(cacheKey) === request) {
      inFlightRequests.delete(cacheKey);
    }
  }
}

async function executeReadWithPersistence(options) {
  const loaded = await persistenceCall(options.persistence, "load");
  const cleaned = await persistenceCall(options.persistence, "cleanup", options.checkedAt);
  const persistentFallback = loaded.value;
  const snapshot = await executeRead({
    ...options,
    fallback: options.memoryFallback ?? persistentFallback ?? options.fallback,
  });

  const liveSucceeded = snapshot.source === "notion_live" && ["connected", "empty"].includes(snapshot.connection.status);
  let recorded;
  if (liveSucceeded) {
    recorded = await persistenceCall(options.persistence, "recordSuccess", snapshot);
  } else {
    recorded = await persistenceCall(options.persistence, "recordFailure", {
      checkedAt: snapshot.connection.checkedAt,
      failure: snapshot.connection.failure ?? snapshot.connection.status,
      lastSuccessAt: snapshot.connection.lastSuccessAt,
    });
  }
  const observed = await persistenceCall(options.persistence, "observe", options.checkedAt);
  const persistenceHealthy = loaded.ok && cleaned.ok && recorded.ok && observed.ok && observed.value;
  const persistenceHealth = persistenceHealthy
    ? observed.value
    : unavailablePersistenceHealth(observed.value);
  return {
    ...snapshot,
    persistence: persistenceHealth,
    recoveryCheck: deriveRecoveryCheck(persistenceHealth, snapshot.connection.status),
  };
}

async function executeRead({ token, dataSourceId, fallback, fetchImpl, timeoutMs, checkedAt, sleepImpl, fallbackRetentionMs }) {
  try {
    const response = await queryCoreQuests({ token, dataSourceId, fetchImpl, timeoutMs, sleepImpl });

    const payload = await response.json();
    if (!Array.isArray(payload.results)) {
      throw new NotionReadError("schema_error");
    }

    const projects = payload.results
      .map(normalizePage)
      .filter((project) => CORE_QUEST_NUMBERS.includes(questNumber(project.id)))
      .sort(compareCoreProjects)
      .slice(0, CORE_QUEST_NUMBERS.length);
    return {
      source: "notion_live",
      connection: {
        status: projects.length ? "connected" : "empty",
        checkedAt,
        lastSuccessAt: checkedAt,
        message: projects.length
          ? "Notion live · up to 3 priority projects"
          : "Notion live · no priority projects to display",
      },
      projects,
      approvals: [],
    };
  } catch (error) {
    const failure = classifyError(error);
    const fallbackSuccessAt = fallback?.connection?.lastSuccessAt ?? fallback?.connection?.checkedAt;
    if (fallbackSuccessAt && isWithinRetention(checkedAt, fallbackSuccessAt, fallbackRetentionMs)) {
      return {
        ...fallback,
        source: "notion_cache",
        connection: {
          status: "stale",
          failure,
          checkedAt,
          lastSuccessAt: fallbackSuccessAt,
          message: `Notion live failed · showing the last successful data from the past 24 hours (${failure})`,
        },
      };
    }
    if (fallbackSuccessAt) {
      return {
        source: "notion_cache",
        connection: {
          status: "expired",
          failure,
          checkedAt,
          lastSuccessAt: fallbackSuccessAt,
          message: `Notion live failed · the last successful snapshot has expired (${failure})`,
        },
        projects: [],
        approvals: [],
      };
    }
    return {
      source: "notion_live",
      connection: {
        status: failure,
        failure,
        checkedAt,
        message: `Notion read failed (${failure})`,
      },
      projects: [],
      approvals: [],
    };
  }
}

async function persistenceCall(persistence, method, argument) {
  if (!persistence || typeof persistence[method] !== "function") return { ok: false, value: null };
  try {
    return { ok: true, value: await persistence[method](argument) };
  } catch {
    // Persistence is best-effort and must never block or reclassify the live read.
    return { ok: false, value: null };
  }
}

function unavailablePersistenceHealth(observed) {
  return {
    available: false,
    status: observed?.status === "migration_missing" ? "migration_missing" : "unavailable",
    schemaVersion: observed?.schemaVersion ?? null,
    lastStoredAt: observed?.lastStoredAt ?? null,
    lastAttemptAt: observed?.lastAttemptAt ?? null,
    lastFailure: observed?.lastFailure ?? null,
  };
}

async function queryCoreQuests({ token, dataSourceId, fetchImpl, timeoutMs, sleepImpl }) {
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetchImpl(
        `https://api.notion.com/v1/data_sources/${encodeURIComponent(dataSourceId)}/query`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Notion-Version": NOTION_VERSION,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            filter: {
              or: CORE_QUEST_NUMBERS.map((number) => ({
                property: "Quest ID",
                unique_id: { equals: number },
              })),
            },
            sorts: [{ property: "Updated", direction: "descending" }],
            page_size: CORE_QUEST_NUMBERS.length,
          }),
          cache: "no-store",
          signal: controller.signal,
        },
      );

      if (response.ok) return response;

      const failure = await classifyNotionResponse(response);
      if (failure.retryable && attempt === 0) {
        await sleepImpl(RETRY_DELAY_MS);
        continue;
      }
      throw new NotionReadError(failure.code);
    } finally {
      clearTimeout(timer);
    }
  }
  throw new NotionReadError("timeout");
}

async function classifyNotionResponse(response) {
  if (response.status === 401 || response.status === 403 || response.status === 404) {
    return { code: "permission_error", retryable: false };
  }
  if (response.status === 429 || response.status >= 500) {
    return { code: "timeout", retryable: true };
  }
  if (response.status === 408) {
    return { code: "timeout", retryable: false };
  }

  try {
    const payload = await response.json();
    if (payload?.code === "unauthorized" || payload?.code === "restricted_resource" || payload?.code === "object_not_found") {
      return { code: "permission_error", retryable: false };
    }
    if (payload?.code === "validation_error" || payload?.code === "invalid_request_url") {
      return { code: "schema_error", retryable: false };
    }
    if (payload?.code === "rate_limited" || payload?.code === "service_unavailable") {
      return { code: "timeout", retryable: true };
    }
  } catch {
    // Do not retain or surface raw Notion responses.
  }

  return { code: "error", retryable: false };
}

function normalizePage(page) {
  const properties = page?.properties;
  if (!properties || REQUIRED_PROPERTIES.some((name) => !(name in properties))) {
    throw new NotionReadError("schema_error");
  }

  const questNumber = properties["Quest ID"]?.unique_id?.number;
  const questPrefix = properties["Quest ID"]?.unique_id?.prefix ?? "YQ";
  const quest = plainText(properties.Quest?.title);
  const status = properties.Status?.status?.name;
  const priority = properties.Priority?.select?.name;
  const owner = properties.Owner?.select?.name;
  const nextQuest = plainText(properties["Next Quest"]?.rich_text);
  const updatedAt = properties.Updated?.last_edited_time ?? page.last_edited_time;

  if (!questNumber || !quest || !status || !priority || !owner || !updatedAt) {
    throw new NotionReadError("schema_error");
  }

  return {
    id: `${questPrefix}-${questNumber}`,
    name: quest,
    status,
    priority,
    owner,
    nextAction: nextQuest || "No next action saved",
    evidence: properties.Evidence?.url ? "Registered" : null,
    updatedAt,
  };
}

function plainText(items) {
  if (!Array.isArray(items)) return "";
  return items.map((item) => item?.plain_text ?? "").join("").trim();
}

function questNumber(id) {
  return Number(String(id).split("-").at(-1));
}

function compareCoreProjects(left, right) {
  if (left.id === "YQ-20") return -1;
  if (right.id === "YQ-20") return 1;
  return Date.parse(right.updatedAt) - Date.parse(left.updatedAt);
}

function ageMs(checkedAt, lastSuccessAt) {
  const age = Date.parse(checkedAt) - Date.parse(lastSuccessAt ?? "");
  return Number.isFinite(age) && age >= 0 ? age : Number.POSITIVE_INFINITY;
}

function isWithinRetention(checkedAt, lastSuccessAt, retentionMs) {
  return ageMs(checkedAt, lastSuccessAt) <= retentionMs;
}

function classifyError(error) {
  if (error instanceof NotionReadError) return error.code;
  if (error?.name === "AbortError") return "timeout";
  return "error";
}

class NotionReadError extends Error {
  constructor(code) {
    super(code);
    this.name = "NotionReadError";
    this.code = code;
  }
}

export function resetNotionReadStateForTests() {
  successCache.clear();
  inFlightRequests.clear();
}
