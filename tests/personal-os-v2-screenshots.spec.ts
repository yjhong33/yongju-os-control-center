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
  await signInAndOpen(page, "habits");
  await page.getByRole("button", { name: "06:35 기상 상태 선택" }).click();
  const dialog = page.getByRole("dialog");
  const states = dialog.getByRole("group", { name: "습관 상태 선택" });
  await expect(states.getByRole("button")).toHaveCount(4);
  const columns = await states.evaluate((element) => getComputedStyle(element).gridTemplateColumns.split(" ").length);
  expect(columns).toBe(2);
  await dialog.getByRole("button", { name: /실패/ }).click();
  await expect(dialog.getByRole("button", { name: "실패로 기록" })).toBeVisible();
  await dialog.getByRole("button", { name: "피곤" }).click();
  await dialog.getByRole("button", { name: "실패로 기록" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.locator('[data-habit="wake"]')).toContainText("실패 · 피곤");
});

test("task edit asks before discarding unsaved changes", async ({ page }) => {
  await signInAndOpen(page, "tasks");
  await page.getByRole("button", { name: "Review today's priority 편집" }).dispatchEvent("click");
  await page.getByLabel("과제 이름").fill("Unsaved edit");
  await page.keyboard.press("Escape");
  const confirmation = page.getByRole("alertdialog", { name: "변경 내용을 버릴까요?" });
  await expect(confirmation).toBeVisible();
  await confirmation.getByRole("button", { name: "계속 편집" }).click();
  await expect(page.getByLabel("과제 이름")).toHaveValue("Unsaved edit");
  await page.keyboard.press("Escape");
  await page.getByRole("alertdialog").getByRole("button", { name: "변경 내용 버리기" }).dispatchEvent("click");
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
  for (let index = 0; index < 6; index += 1) await page.getByRole("button", { name: "건너뛰기" }).click();
  await expect(page.getByRole("heading", { name: "마무리" })).toBeVisible();
  await expect(page.getByText("draft preserved exactly")).toBeVisible();
  await expect(page.getByRole("button", { name: "6번 답을 내일 할 일로 추가" })).toBeVisible();
});

test("each habit insight has 30 accessible 44px history targets in a 15-column grid", async ({ page }) => {
  await signInAndOpen(page, "insights");
  const grid = page.getByRole("group", { name: "06:35 기상 최근 30일 습관 기록" });
  await expect(grid.getByRole("button")).toHaveCount(30);
  const measurement = await grid.evaluate((element) => ({
    columns: getComputedStyle(element).gridTemplateColumns.split(" ").length,
    cellWidth: element.querySelector("button")?.getBoundingClientRect().width ?? 0,
    cellHeight: element.querySelector("button")?.getBoundingClientRect().height ?? 0,
  }));
  expect(measurement.columns).toBe(15);
  expect(measurement.cellWidth).toBeGreaterThanOrEqual(44);
  expect(measurement.cellHeight).toBeGreaterThanOrEqual(44);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});
