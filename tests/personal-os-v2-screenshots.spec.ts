import { expect, test } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import path from "node:path";

const sections = [
  ["today", "오늘"],
  ["tasks", "할 일"],
  ["habits", "습관"],
  ["reflection", "회고"],
  ["insights", "인사이트"],
] as const;
const widths = [360, 390, 430] as const;
const themes = ["light", "dark"] as const;
const screenshotDirectory = path.resolve("docs/personal-os/screenshots");
type QaTask = { id: string; title: string; status: string; dueDate: string | null; priority: boolean; completedOn: string | null; source: string; createdAt: number; repeat: string; projectId?: string | null };
type QaSnapshot = {
  source: string;
  habits: Array<{ id: string; name: string; slot: string; order: number }>;
  habitLogs: Record<string, { state: string; causes: string[] }>;
  tasks: QaTask[];
  reflections: Record<string, { answers: string[]; freeText: string }>;
  decisions: Array<{ id: string; title: string; options: string; hard: string; gaveUp: string; criteria: string; process: string; learned: string; interpretation: string }>;
  weeklyReflections?: Record<string, { weekStart: string; goal: string; achievements: string; failures: string; nextActions: string; freeText: string }>;
};
type QaMutation = { operation: string; clientMutationId: string; habitId?: string; date?: string; state?: string; causes?: string[]; task?: Partial<QaTask> & { title: string }; habit?: { name: string; slot: string; description?: string }; patch?: Record<string, unknown>; id?: string; status?: string; reflection?: { answers?: string[]; freeText: string; weekStart?: string; goal?: string; achievements?: string; failures?: string; nextActions?: string }; projectId?: string | null };
const qaSnapshot: QaSnapshot = {
  source: "persistent",
  habits: [
    { id: "wake", name: "06:35 기상", slot: "morning", order: 0 },
    { id: "water", name: "기상 직후 물 마시기", slot: "morning", order: 1 },
    { id: "nails", name: "손톱 물어뜯지 않기", slot: "allday", order: 2 },
    { id: "no-lying", name: "퇴근 후 바로 눕지 않기", slot: "evening", order: 3 },
    { id: "exercise", name: "매일 운동하기", slot: "evening", order: 4 },
  ],
  habitLogs: {},
  tasks: [{ id: "task-review", title: "Review today's priority", status: "open", dueDate: "2026-11-08", priority: true, completedOn: null, source: "QA fixture", createdAt: 1, repeat: "none" }],
  reflections: {},
  decisions: [{ id: "career-transition", title: "삼성디스플레이 → Lam Research Field Process Engineer", options: "", hard: "", gaveUp: "", criteria: "", process: "", learned: "", interpretation: "" }],
};

test.beforeEach(async ({ page }) => {
  const snapshot = structuredClone(qaSnapshot);
  const mutationResults = new Map<string, unknown>();
  await page.route("**/api/gmail**", (route) => route.fulfill({ json: { status: "not_configured", messages: [], nextPageToken: null } }));
  await page.route("**/api/personal-os**", async (route) => {
    if (route.request().method() === "GET") return route.fulfill({ json: { snapshot, context: { goal: null, project: null, projects: [] }, today: "2026-11-08" } });
    const input = route.request().postDataJSON() as QaMutation;
    if (mutationResults.has(input.clientMutationId)) return route.fulfill({ json: { result: mutationResults.get(input.clientMutationId) } });
    let result: unknown;
    if (input.operation === "habit.set") {
      const key = `${input.habitId}:${input.date}`;
      if (input.state === "unknown") delete snapshot.habitLogs[key];
      else snapshot.habitLogs[key] = { state: input.state ?? "unknown", causes: input.state === "failure" ? input.causes ?? [] : [] };
      result = snapshot.habitLogs[key] ?? { state: "unknown", causes: [] };
    } else if (input.operation === "habit.create") {
      const habit = { id: `fixture-${input.clientMutationId}`, name: input.habit?.name ?? "새 습관", slot: input.habit?.slot ?? "morning", order: snapshot.habits.length };
      snapshot.habits.push(habit); result = habit;
    } else if (input.operation === "habit.update") {
      const habit = snapshot.habits.find((item) => item.id === input.id);
      if (habit) Object.assign(habit, input.patch);
      result = habit;
      if (input.patch?.active === false) snapshot.habits = snapshot.habits.filter((item) => item.id !== input.id);
    } else if (input.operation === "task.create") {
      const created: QaTask = { id: `fixture-${input.clientMutationId}`, title: input.task?.title ?? "새 과제", status: input.task?.status ?? "open", dueDate: input.task?.dueDate ?? null, priority: input.task?.priority ?? false, completedOn: null, source: input.task?.source ?? "30-day experiment", createdAt: Date.now(), repeat: input.task?.repeat ?? "none" };
      result = created; snapshot.tasks.unshift(created);
    } else if (input.operation === "task.update") {
      const task = snapshot.tasks.find((item) => item.id === input.id);
      if (task) Object.assign(task, input.patch, input.patch?.status === "completed" ? { completedOn: "2026-11-08" } : {});
      result = task;
    } else if (input.operation === "task.instance.set") {
      const task = snapshot.tasks.find((item) => item.id === input.id);
      if (task) Object.assign(task, { status: input.status, completedOn: input.status === "completed" ? input.date ?? null : null });
      result = { id: input.id, date: input.date, status: input.status };
    } else if (input.operation === "task.delete") {
      snapshot.tasks = snapshot.tasks.filter((item) => item.id !== input.id); result = { id: input.id, deleted: true };
    } else if (input.operation === "reflection.save") {
      snapshot.reflections[input.date ?? ""] = { answers: input.reflection?.answers ?? [], freeText: input.reflection?.freeText ?? "" }; result = input.reflection;
    } else if (input.operation === "weekly_reflection.save") {
      const weekly = input.reflection as NonNullable<QaSnapshot["weeklyReflections"]>[string];
      snapshot.weeklyReflections ??= {};
      snapshot.weeklyReflections[weekly.weekStart] = weekly;
      result = weekly;
    } else if (input.operation === "decision.save") {
      const decision = snapshot.decisions.find((item) => item.id === input.id); if (decision) Object.assign(decision, input.patch); result = decision;
    } else if (input.operation === "experiment.link_project") {
      result = { projectId: input.projectId };
    }
    mutationResults.set(input.clientMutationId, result);
    return route.fulfill({ json: { result } });
  });
});

for (const [section, label] of sections) {
  for (const width of widths) {
    for (const theme of themes) {
      test(`${label} ${width}px ${theme}`, async ({ page }) => {
        await page.setViewportSize({ width, height: 844 });
        await page.emulateMedia({ colorScheme: theme, reducedMotion: "reduce" });
        await page.goto("/signin-with-chatgpt?return_to=%2Flife%2Fexperiment");
        await page.goto(`/life/experiment?pt=${section}`);
        await expect(page.getByRole("navigation", { name: "실험 섹션" })).toBeVisible();
        await expect(page.getByRole("navigation", { name: "실험 섹션" }).getByRole("button", { name: label })).toHaveAttribute("aria-pressed", "true");
        await page.evaluate((mode) => {
          document.documentElement.dataset.theme = mode;
          const screen = document.querySelector<HTMLElement>(".pos-screen");
          if (screen) screen.dataset.posTheme = mode;
        }, theme);
        await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
        await mkdir(screenshotDirectory, { recursive: true });
        await page.screenshot({
          path: path.join(screenshotDirectory, `${section}-${width}-${theme}.png`),
          fullPage: false,
          animations: "disabled",
        });
      });
    }
  }
}

async function signInAndOpen(page: import("@playwright/test").Page, section: string) {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/signin-with-chatgpt?return_to=%2Flife%2Fexperiment");
  await page.goto(`/life/experiment?pt=${section}`);
  await expect(page.getByRole("navigation", { name: "실험 섹션" })).toBeVisible();
  await page.waitForTimeout(700); // allow the client component to hydrate before interaction checks
}

test("habit sheet records all four states and requires explicit failure action", async ({ page }) => {
  await signInAndOpen(page, "today");
  await page.getByRole("button", { name: "06:35 기상 상태 선택" }).click();
  const dialog = page.getByRole("dialog");
  const states = dialog.getByRole("group", { name: "습관 상태 선택" });
  await expect(states.getByRole("button")).toHaveCount(4);
  const columns = await states.evaluate((element) => getComputedStyle(element).gridTemplateColumns.split(" ").length);
  expect(columns).toBe(2);
  await dialog.getByRole("button", { name: /실패/ }).click();
  await expect(dialog.getByRole("button", { name: "실패로 기록" })).toBeVisible();
  await dialog.getByRole("button", { name: "피곤함" }).click();
  await dialog.getByRole("button", { name: "실패로 기록" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.locator('[data-habit="wake"]')).toContainText("실패 · 피곤함");
  await page.getByRole("button", { name: "실행 취소" }).click();
  await expect(page.locator('[data-habit="wake"]')).toContainText("미확인");
});

test("saved habit record is restored after a page reload", async ({ page }) => {
  await signInAndOpen(page, "today");
  await page.getByRole("button", { name: /06:35 기상: 미확인.*누르면 완료로/ }).click();
  await expect(page.locator('[data-habit="wake"]')).toContainText("완료");
  await expect(page.getByRole("status").filter({ hasText: "저장됨" })).toBeVisible();
  await page.reload();
  await expect(page.locator('[data-habit="wake"]')).toContainText("완료");
});

test("task edit asks before discarding unsaved changes", async ({ page }) => {
  await signInAndOpen(page, "tasks");
  await page.getByRole("button", { name: "Review today's priority 편집" }).dispatchEvent("click");
  await page.getByLabel("제목").fill("Unsaved edit");
  await page.keyboard.press("Escape");
  const confirmation = page.getByRole("alertdialog", { name: "변경 내용을 버릴까요?" });
  await expect(confirmation).toBeVisible();
  await confirmation.getByRole("button", { name: "계속 편집" }).click();
  await expect(page.getByLabel("제목")).toHaveValue("Unsaved edit");
  await page.keyboard.press("Escape");
  await page.getByRole("alertdialog").getByRole("button", { name: "버리기" }).dispatchEvent("click");
  await expect(page.getByRole("dialog")).toBeHidden();
});

test("reflection has seven progress cells and restores device draft after refresh", async ({ page }) => {
  await signInAndOpen(page, "reflection");
  const answer = page.getByLabel(/1\. 오늘 앞으로 나아갔는가/);
  await answer.fill("draft preserved exactly");
  const progress = page.getByRole("progressbar", { name: "회고 진행" });
  await expect(progress.locator("span")).toHaveCount(7);
  await page.reload();
  await expect(page.getByLabel(/1\. 오늘 앞으로 나아갔는가/)).toHaveValue("draft preserved exactly");
  await page.getByRole("button", { name: "다음", exact: true }).click();
  for (let index = 0; index < 5; index += 1) await page.getByRole("button", { name: "건너뛰기" }).click();
  await expect(page.getByRole("heading", { name: "마무리" })).toBeVisible();
  await expect(page.getByText("draft preserved exactly")).toBeVisible();
  await expect(page.getByRole("button", { name: "6번 답을 내일 할 일로 추가" })).toBeVisible();
});

test("each habit insight has a compact 15 by 2 status grid with a screen reader summary", async ({ page }) => {
  await signInAndOpen(page, "insights");
  const grid = page.locator('[aria-hidden="true"].grid').filter({ has: page.locator("span[title^='2026-']") }).first();
  await expect(grid.locator("span[title^='2026-']")).toHaveCount(30);
  const measurement = await grid.evaluate((element) => ({
    columns: getComputedStyle(element).gridTemplateColumns.split(" ").length,
    rows: getComputedStyle(element).gridTemplateRows.split(" ").length,
    width: element.getBoundingClientRect().width,
  }));
  expect(measurement.columns).toBe(15);
  expect(measurement.rows).toBe(2);
  expect(measurement.width).toBeLessThanOrEqual(340);
  await expect(page.locator(".sr-only").filter({ hasText: "06:35 기상 최근 30일 요약" }).first()).toBeAttached();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});

for (const kind of ["habit-sheet", "task-edit-sheet"] as const) {
  for (const width of widths) for (const theme of themes) {
    test(`${kind} ${width}px ${theme}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 });
      await page.emulateMedia({ colorScheme: theme, reducedMotion: "reduce" });
      await page.goto("/signin-with-chatgpt?return_to=%2Flife%2Fexperiment");
      await page.goto(`/life/experiment?pt=${kind === "habit-sheet" ? "today" : "tasks"}`);
      await expect(page.getByRole("navigation", { name: "실험 섹션" })).toBeVisible();
      await page.waitForTimeout(700);
      await page.evaluate((mode) => { document.documentElement.dataset.theme = mode; const screen = document.querySelector<HTMLElement>(".pos-screen"); if (screen) screen.dataset.posTheme = mode; }, theme);
      if (kind === "habit-sheet") await page.getByRole("button", { name: "06:35 기상 상태 선택" }).click();
      else await page.getByRole("button", { name: "Review today's priority 편집" }).dispatchEvent("click");
      await expect(page.getByRole("dialog")).toBeVisible();
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      await mkdir(screenshotDirectory, { recursive: true });
      await page.screenshot({ path: path.join(screenshotDirectory, `${kind}-${width}-${theme}.png`), fullPage: false, animations: "disabled" });
    });
  }
}

test("insights display saved-data metrics without exposing a sample-data switch", async ({ page }) => {
  await signInAndOpen(page, "insights");
  await expect(page.getByRole("button", { name: "샘플 보기" })).toHaveCount(0);
  await expect(page.getByText("저장된 기록만 계산하며, 미기록은 실패로 계산하지 않습니다.")).toBeVisible();
});

test("habits can be added from the persistent habit editor", async ({ page }) => {
  await signInAndOpen(page, "habits");
  await page.locator("summary").filter({ hasText: "습관 추가" }).click();
  const editor = page.locator("details").filter({ has: page.getByRole("button", { name: "습관 만들기" }) });
  await editor.getByLabel("이름").fill("스트레칭");
  await editor.getByRole("button", { name: "습관 만들기" }).click();
  await expect(page.getByText("스트레칭", { exact: true }).first()).toBeVisible();
});

test("weekly reflection persists and restores its text after refresh", async ({ page }) => {
  await signInAndOpen(page, "insights");
  await page.getByLabel("주간 목표").fill("주간 QA 목표");
  await page.getByRole("button", { name: "주간 회고 저장" }).click();
  await expect(page.getByText("저장된 회고")).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("주간 목표")).toHaveValue("주간 QA 목표");
});

test("Needs Attention uses real task state and clearly reports unavailable Gmail", async ({ page }) => {
  await signInAndOpen(page, "insights");
  await expect(page.getByRole("heading", { name: "이메일 · Needs Attention" })).toBeVisible();
  await expect(page.getByText(/Gmail 연결 설정이 아직 준비되지 않았습니다/)).toBeVisible();
  await expect(page.getByText("Review today's priority")).toBeVisible();
});

test("Gmail Needs Attention shows a classified message and saves Curlio-only acknowledgement", async ({ page }) => {
  const operations: Array<Record<string, unknown>> = [];
  await page.route("**/api/gmail**", async (route) => {
    if (route.request().method() === "GET") return route.fulfill({ json: {
      status: "connected", connectedEmail: null, lastSyncAt: 1794182400000,
      nextPageToken: null,
      messages: [{
        id: "gmail-msg-1", threadId: "gmail-thread-1", from: "McKinsey Insights <insights@mckinsey.com>",
        subject: "Industrial outlook", snippet: "Read the new research report", receivedAt: 1794182400000,
        unread: true, labels: ["INBOX", "UNREAD"], status: "open", snoozedUntil: null,
        classification: { type: "research_insights", confidence: 0.72, reason: "리서치 메일" },
      }],
    } });
    const operation = route.request().postDataJSON() as Record<string, unknown>;
    operations.push(operation);
    return route.fulfill({ json: { result: { messageId: operation.messageId, status: operation.operation } } });
  });
  await signInAndOpen(page, "insights");
  const card = page.getByRole("article").filter({ hasText: "Industrial outlook" });
  await expect(card).toContainText("리서치·인사이트");
  await expect(card).toContainText("읽지 않음");
  await expect(card.getByRole("link", { name: "Gmail 원문" })).toHaveAttribute("href", /mail\.google\.com\/mail\/u\/0\/\#all\/gmail-msg-1/);
  await card.getByRole("button", { name: "확인 완료" }).click();
  await expect(card).toHaveCount(0);
  expect(operations).toHaveLength(1);
  expect(operations[0].operation).toBe("done");
  await page.getByRole("button", { name: "완료·숨김 보기" }).click();
  await expect(page.getByRole("article").filter({ hasText: "Industrial outlook" })).toContainText("확인 완료");
});

test("habit tab state segments update the selected habit without a separate save button", async ({ page }) => {
  await signInAndOpen(page, "habits");
  const card = page.locator('[data-habit-card="wake"]');
  const segment = card.getByRole("group", { name: /상태$/ });
  await segment.getByRole("button", { name: "N/A" }).click();
  await expect(card).toContainText("해당 없음");
  await segment.getByRole("button", { name: "미확인" }).click();
  await expect(card).toContainText("미확인");
  await segment.getByRole("button", { name: "실패" }).click();
  await expect(card.getByRole("group", { name: "실패 원인 (선택)" })).toBeVisible();
});

test("future dates keep tasks plannable but disable habit and reflection inputs", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/signin-with-chatgpt?return_to=%2Flife%2Fexperiment");
  await page.goto("/life/experiment?pt=habits&date=2026-11-10");
  await expect(page.getByRole("navigation", { name: "실험 섹션" })).toBeVisible();
  await page.waitForTimeout(700);
  const card = page.locator('[data-habit-card="wake"]');
  await expect(card.getByRole("button", { name: "완료" })).toBeDisabled();
  await page.getByRole("button", { name: "회고" }).click();
  await expect(page.getByLabel(/1\. 오늘 앞으로 나아갔는가/)).toBeDisabled();
  await expect(page.getByText("미래 날짜에서는 회고를 입력할 수 없습니다.")).toBeVisible();
});
