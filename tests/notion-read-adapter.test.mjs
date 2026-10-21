import test from "node:test";
import assert from "node:assert/strict";
import { readNotionSnapshot, resetNotionReadStateForTests } from "../lib/notion/notion-read-adapter.mjs";

const now = () => "2026-09-27T04:00:00.000Z";
const fallback = {
  source: "notion_cache",
  connection: { status: "cached", checkedAt: now(), lastSuccessAt: now(), message: "cache" },
  projects: [{ id: "YQ-20", name: "cached" }],
  approvals: [],
};

test.afterEach(() => resetNotionReadStateForTests());

function page(overrides = {}) {
  return {
    last_edited_time: "2026-09-27T03:00:00.000Z",
    properties: {
      "Quest ID": { unique_id: { prefix: "YQ", number: 20 } },
      Quest: { title: [{ plain_text: "YONGJU OS Control Center 구축" }] },
      Status: { status: { name: "In progress" } },
      Priority: { select: { name: "긴급" } },
      Owner: { select: { name: "AI 비서실장" } },
      "Next Quest": { rich_text: [{ plain_text: "live adapter 검증" }] },
      Evidence: { url: "https://example.invalid/private" },
      Updated: { last_edited_time: "2026-09-27T03:00:00.000Z" },
      ...overrides,
    },
  };
}

function response(status, payload) {
  return {
    status,
    ok: status >= 200 && status < 300,
    json: async () => payload,
  };
}

test("normalizes a successful live response without exposing evidence URLs", async () => {
  let request;
  const snapshot = await readNotionSnapshot({
    token: "secret-value",
    dataSourceId: "source-id",
    now,
    fetchImpl: async (url, options) => {
      request = { url, options };
      return response(200, { results: [page()] });
    },
  });
  assert.equal(snapshot.source, "notion_live");
  assert.equal(snapshot.connection.status, "connected");
  assert.equal(snapshot.connection.lastSuccessAt, now());
  assert.equal(snapshot.projects[0].id, "YQ-20");
  assert.equal(snapshot.projects[0].evidence, "Registered");
  assert.equal(request.options.method, "POST");
  assert.equal(request.options.cache, "no-store");
  assert.deepEqual(JSON.parse(request.options.body), {
    filter: {
      or: [20, 14, 8].map((number) => ({
        property: "Quest ID",
        unique_id: { equals: number },
      })),
    },
    sorts: [{ property: "Updated", direction: "descending" }],
    page_size: 3,
  });
  assert.doesNotMatch(JSON.stringify(snapshot), /secret-value|example\.invalid/);
});

test("keeps only core quests and places YQ-20 first", async () => {
  const snapshot = await readNotionSnapshot({
    token: "secret",
    dataSourceId: "source",
    now,
    fetchImpl: async () => response(200, {
      results: [
        page({ "Quest ID": { unique_id: { prefix: "YQ", number: 14 } }, Updated: { last_edited_time: "2026-09-27T03:30:00.000Z" } }),
        page({ "Quest ID": { unique_id: { prefix: "YQ", number: 99 } } }),
        page(),
        page({ "Quest ID": { unique_id: { prefix: "YQ", number: 8 } } }),
      ],
    }),
  });
  assert.deepEqual(snapshot.projects.map(({ id }) => id), ["YQ-20", "YQ-14", "YQ-8"]);
});

test("returns empty for a valid response without rows", async () => {
  const snapshot = await readNotionSnapshot({
    token: "secret",
    dataSourceId: "source",
    now,
    fetchImpl: async () => response(200, { results: [] }),
  });
  assert.equal(snapshot.connection.status, "empty");
});

test("classifies permission errors", async () => {
  const snapshot = await readNotionSnapshot({
    token: "secret",
    dataSourceId: "source",
    now,
    fetchImpl: async () => response(403, {}),
  });
  assert.equal(snapshot.connection.status, "permission_error");
});

test("classifies inaccessible data sources without surfacing the response", async () => {
  const fallbackSnapshot = await readNotionSnapshot({
    token: "secret",
    dataSourceId: "source",
    fallback,
    now,
    fetchImpl: async () => response(404, {
      code: "object_not_found",
      message: "contains private workspace details",
    }),
  });
  assert.equal(fallbackSnapshot.connection.status, "stale");
  assert.equal(fallbackSnapshot.connection.failure, "permission_error");
  assert.doesNotMatch(JSON.stringify(fallbackSnapshot), /private workspace details/);
});

test("classifies Notion validation responses as schema errors", async () => {
  const snapshot = await readNotionSnapshot({
    token: "secret",
    dataSourceId: "source",
    now,
    fetchImpl: async () => response(400, { code: "validation_error" }),
  });
  assert.equal(snapshot.connection.status, "schema_error");
});

test("classifies rate limits as timeouts", async () => {
  let requests = 0;
  let sleeps = 0;
  const snapshot = await readNotionSnapshot({
    token: "secret",
    dataSourceId: "source",
    now,
    fetchImpl: async () => {
      requests += 1;
      return response(429, { code: "rate_limited" });
    },
    sleepImpl: async (delayMs) => {
      sleeps += 1;
      assert.equal(delayMs, 250);
    },
  });
  assert.equal(snapshot.connection.status, "timeout");
  assert.equal(requests, 2);
  assert.equal(sleeps, 1);
});

test("retries one server failure and then succeeds", async () => {
  let requests = 0;
  const snapshot = await readNotionSnapshot({
    token: "secret",
    dataSourceId: "source",
    now,
    sleepImpl: async () => {},
    fetchImpl: async () => {
      requests += 1;
      return requests === 1
        ? response(503, { code: "service_unavailable" })
        : response(200, { results: [page()] });
    },
  });
  assert.equal(snapshot.connection.status, "connected");
  assert.equal(requests, 2);
});

test("classifies schema changes", async () => {
  const broken = page();
  delete broken.properties.Owner;
  const snapshot = await readNotionSnapshot({
    token: "secret",
    dataSourceId: "source",
    now,
    fetchImpl: async () => response(200, { results: [broken] }),
  });
  assert.equal(snapshot.connection.status, "schema_error");
});

test("classifies timeouts", async () => {
  const snapshot = await readNotionSnapshot({
    token: "secret",
    dataSourceId: "source",
    now,
    timeoutMs: 1,
    fetchImpl: async (_url, { signal }) =>
      new Promise((_resolve, reject) => {
        signal.addEventListener("abort", () => {
          const error = new Error("aborted");
          error.name = "AbortError";
          reject(error);
        });
      }),
  });
  assert.equal(snapshot.connection.status, "timeout");
});

test("returns stale cache with the failure reason", async () => {
  const snapshot = await readNotionSnapshot({
    token: "secret",
    dataSourceId: "source",
    fallback,
    now,
    fetchImpl: async () => response(401, {}),
  });
  assert.equal(snapshot.source, "notion_cache");
  assert.equal(snapshot.connection.status, "stale");
  assert.equal(snapshot.connection.failure, "permission_error");
  assert.equal(snapshot.connection.checkedAt, now());
  assert.equal(snapshot.connection.lastSuccessAt, fallback.connection.lastSuccessAt);
  assert.equal(snapshot.projects[0].name, "cached");
});

test("marks fallback expired and hides data after the 24 hour display window", async () => {
  const snapshot = await readNotionSnapshot({
    token: "secret",
    dataSourceId: "source",
    fallback,
    now: () => "2026-09-28T04:00:00.001Z",
    fetchImpl: async () => response(401, {}),
  });
  assert.equal(snapshot.source, "notion_cache");
  assert.equal(snapshot.connection.status, "expired");
  assert.equal(snapshot.connection.failure, "permission_error");
  assert.deepEqual(snapshot.projects, []);
});

test("reuses a successful snapshot for repeated calls within 30 seconds", async () => {
  let requests = 0;
  const options = {
    token: "secret",
    dataSourceId: "source",
    fetchImpl: async () => {
      requests += 1;
      return response(200, { results: [page()] });
    },
  };
  const first = await readNotionSnapshot({ ...options, now: () => "2026-09-27T04:00:00.000Z" });
  const second = await readNotionSnapshot({ ...options, now: () => "2026-09-27T04:00:29.999Z" });
  assert.equal(first, second);
  assert.equal(requests, 1);
});

test("coalesces concurrent reads into one Notion request", async () => {
  let requests = 0;
  let resolveFetch;
  const fetchImpl = async () => {
    requests += 1;
    return new Promise((resolve) => { resolveFetch = resolve; });
  };
  const first = readNotionSnapshot({ token: "secret", dataSourceId: "source", now, fetchImpl });
  const second = readNotionSnapshot({ token: "secret", dataSourceId: "source", now, fetchImpl });
  await new Promise((resolve) => setImmediate(resolve));
  resolveFetch(response(200, { results: [page()] }));
  const [firstSnapshot, secondSnapshot] = await Promise.all([first, second]);
  assert.equal(requests, 1);
  assert.equal(firstSnapshot, secondSnapshot);
});
