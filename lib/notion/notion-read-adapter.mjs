const NOTION_VERSION = "2026-03-11";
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

export async function readNotionSnapshot({
  token,
  dataSourceId,
  fallback,
  fetchImpl = fetch,
  timeoutMs = 5000,
  now = () => new Date().toISOString(),
}) {
  const checkedAt = now();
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
        body: JSON.stringify({ page_size: 20 }),
        cache: "no-store",
        signal: controller.signal,
      },
    );

    if (!response.ok) {
      throw new NotionReadError(await classifyNotionResponse(response));
    }

    const payload = await response.json();
    if (!Array.isArray(payload.results)) {
      throw new NotionReadError("schema_error");
    }

    const projects = payload.results.map(normalizePage);
    return {
      source: "notion_live",
      connection: {
        status: projects.length ? "connected" : "empty",
        checkedAt,
        message: projects.length
          ? "Notion 실시간 읽기 연결"
          : "Notion 연결됨 · 표시할 진행 퀘스트 없음",
      },
      projects,
      approvals: [],
    };
  } catch (error) {
    const failure = classifyError(error);
    if (fallback?.projects?.length) {
      return {
        ...fallback,
        source: "notion_cache",
        connection: {
          status: "stale",
          failure,
          checkedAt,
          message: `Notion 실시간 읽기 실패 · 마지막 성공 데이터 표시 (${failure})`,
        },
      };
    }
    return {
      source: "notion_live",
      connection: {
        status: failure,
        failure,
        checkedAt,
        message: `Notion 읽기 실패 (${failure})`,
      },
      projects: [],
      approvals: [],
    };
  } finally {
    clearTimeout(timer);
  }
}

async function classifyNotionResponse(response) {
  if (response.status === 401 || response.status === 403 || response.status === 404) {
    return "permission_error";
  }
  if (response.status === 408 || response.status === 429 || response.status >= 500) {
    return "timeout";
  }

  try {
    const payload = await response.json();
    if (payload?.code === "unauthorized" || payload?.code === "restricted_resource" || payload?.code === "object_not_found") {
      return "permission_error";
    }
    if (payload?.code === "validation_error" || payload?.code === "invalid_request_url") {
      return "schema_error";
    }
    if (payload?.code === "rate_limited" || payload?.code === "service_unavailable") {
      return "timeout";
    }
  } catch {
    // Do not retain or surface raw Notion responses.
  }

  return "error";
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
    nextAction: nextQuest || "다음 행동 미등록",
    evidence: properties.Evidence?.url ? "등록됨" : null,
    updatedAt,
  };
}

function plainText(items) {
  if (!Array.isArray(items)) return "";
  return items.map((item) => item?.plain_text ?? "").join("").trim();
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
