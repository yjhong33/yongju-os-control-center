// UX-10: the app's own UI text is English. This scans app-owned UI source for Hangul outside comments.
// Korean user data, mail, documents and source titles are not UI text and stay as written, so they never fail this test:
// they come from the server/D1 at run time, or live in the data files listed in NOT_UI below.
// Server-generated messages (app/api, lib/* stores and APIs) belong to Codex and are tracked in
// docs/contracts/ux-10-frontend.md rather than here.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const HANGUL = /[가-힣ㄱ-ㆎ]/;

// Files that are not app-owned UI text, with the reason.
const NOT_UI = new Map([
  ['app/components/v2/personal-os/habit-quick-start.tsx', 'Bilingual project quick-add entry with paired useT starter labels and mobile/desktop browser coverage'],
  ['app/components/v2/personal-os/streak-continuation-chart.tsx', 'Bilingual actual streak-day line plot; useT labels, real sample counts and axes, browser locale coverage'],
  ['app/onboarding/story-app-preview.tsx', 'Actual bilingual app components on fictional memory-only example records; labels paired with useT'],
  ['app/components/v2/home/home-habit-checklist.tsx', 'Shared bilingual actual home checklist; paired useT labels, guest continuity and onboarding preview browser coverage'],
  ['app/components/v2/guest/guest-home.tsx', 'Bilingual device-backed home using paired useT labels and shared account presentation; locale/browser continuity checks'],
  ['app/components/v2/personal-os/reflection-month-calendar.tsx', 'Bilingual reflection month browser: all labels paired through t(English, Korean), localized Intl dates and week-start labels; Korean/English mobile/Large/desktop browser coverage'],
  ['app/components/v2/personal-os/pattern-record-explorer.tsx', 'Bilingual native daily-record explorer: all labels/statuses paired through t(English, Korean), browser coverage of Korean and English date/readout/range/actions'],
  ['app/components/v2/personal-os/habit-tips.tsx', 'Bilingual Tips carousel controls and categories; existing dynamic advice/evidence retained with its language, browser locale coverage'],
  ['app/components/v2/weekly/weekly-history.tsx', 'Read-only bilingual weekly journal: all labels in t(English, Korean), mobile locale coverage'],
  ['app/components/v2/personal-os/habit-ribbons.tsx', 'Bilingual actual-rate contour graphic; accessible labels and empty state use t(English, Korean), covered by locale browser checks'],
  ['app/components/v2/personal-os/deep-insights.tsx', 'Bilingual deeper insights (keystone, hard day, habit type, golden time): all labels and fixed sentences paired through t(English, Korean), Korean/English browser review'],
  ['app/components/v2/personal-os/insight-explorer.tsx', 'Bilingual summary/detail explorer, all labels paired through t(English, Korean)'],
  ['app/components/v2/settings/push-alerts.tsx', 'Bilingual 고비 알림 switch: labels and notices paired through t(English, Korean)'],
  ['app/components/v2/personal-os/hard-day-moments.tsx', 'Bilingual hard-day sheet and pass capsule: every label paired through t(English, Korean), Korean/English browser test'],
  ['app/components/v2/personal-os/record-wave.tsx', 'Bilingual data-driven wave figure with t(English, Korean) axis/caption labels'],
  ['app/components/v2/project/project-card-progress.tsx', 'Bilingual elapsed-period metric with t(English, Korean) labels and mobile locale coverage'],
  ['app/components/v2/personal-os/record-discovery.tsx', 'Bilingual evidence-based narrative; t(English, Korean), browser locale coverage'],
  ['app/components/v2/project/project-card-facts.tsx', 'Shared bilingual card facts with t(English, Korean) pairs; browser locale coverage'],
  ['app/components/v2/guest/context-help.tsx', 'Culio onboarding: Korean-default contextual help with t(English, Korean) pairs; browser locale coverage'],
  ['app/components/v2/guest/dialog.tsx', 'Culio onboarding: bilingual accessible dialog close label in t(English, Korean)'],
  ['app/components/v2/guest/guest-workspace.tsx', 'Culio onboarding: Korean-default local UI, t(English, Korean) pairs and paired title tables; browser locale coverage'],
  ['app/components/v2/personal-os/insight-summary.tsx', 'Shared account/guest/demo summary: bilingual t(English, Korean) labels; existing Korean summary preserved'],
  ['app/components/v2/home/focus.mjs', 'ordering only: home-view uses buildNowList for card order; its badge/reason text is never rendered'],
  ['app/components/sidebar-nav.tsx', 'legacy, not imported'],
  ['app/components/mobile-nav.tsx', 'legacy, not imported'],
  ['app/components/nav-items.ts', 'legacy, only imported by the legacy navs'],
  ['app/components/search-link.tsx', 'legacy, not imported'],
  ['app/home-briefing.tsx', 'legacy, not imported'],
  ['app/components/v2/project/project-tab-labels.ts', 'intended Korean (UX-11): project detail tab labels; keys and URL values stay English'],
  ['app/components/v2/project/grants-panel.tsx', 'intended Korean (UX-18): app text of the 지원 사업 tab only, by user request; other screens stay English'],
  ['app/components/v2/launch-screen.tsx', 'intended Korean (UX-26): the start screen design\'s waiting line 잠시만 기다려 주세요; the rest stays English'],
  ['app/components/v2/personal-os/thirty-days-screen.tsx', 'intended Korean (user request 2026-11-12): the 30 Days record screen is written in Korean'],
  ['app/components/v2/personal-os/thirty-days-manage.tsx', 'intended Korean (user request 2026-11-12): the 30 Days list manager is part of the Korean record screen'],
  ['app/components/v2/personal-os/item-icon.tsx', 'Korean keywords that pick a to-do icon from the item name (matching data, not UI text)'],
  ['app/components/v2/personal-os/thirty-days-insight-panels.tsx', 'existing Korean account insight panels reused unchanged by the local source'],
  ['app/components/v2/personal-os/thirty-days-insights.tsx', 'intended Korean (user request 2026-11-12): the 30 Days insights tab is written in Korean'],
  ['app/components/v2/personal-os/thirty-days-reflections.tsx', 'intended Korean (user request 2026-11-15): the reflections list in the 30 Days insights tab is written in Korean'],
  ['app/settings/settings-screen.tsx', 'intended Korean (user request 2026-11-23): friends\' Settings reads in Korean unless English dominant is on; every Korean text sits beside its English one in t()'],
  ['app/components/v2/settings/account-rows.tsx', 'intended Korean (user request 2026-11-23): Settings rows in t(English, Korean) pairs'],
  ['app/components/v2/calendar/calendar-settings.tsx', 'intended Korean (user request 2026-11-23): Settings › Calendar in t(English, Korean) pairs'],
  ['app/components/v2/settings/preferences.ts', 'intended Korean (user request 2026-11-23): connection words in t(English, Korean) pairs'],
  ['app/components/v2/calendar/calendar-view.tsx', 'intended Korean (user request 2026-11-23): Korean weekday names when English dominant is off; English ones stay beside them'],
  ['app/components/v2/calendar/home-calendar-aside.tsx', 'intended Korean (user request 2026-11-23): Korean weekday names when English dominant is off; English ones stay beside them'],
  ['app/components/v2/settings/my-records.tsx', 'intended Korean (user request 2026-11-24): Settings › 내 기록 in t(English, Korean) pairs'],
  ['app/profile/profile-screen.tsx', 'intended Korean (user request 2026-11-23): the friends\' My page follows the Korean reference screenshot'],
  ['app/profile/badges.ts', 'intended Korean (2026-11-29): the badge names moved out of profile-screen.tsx, shared with Home'],
  ['app/components/v2/weather/current-location.ts', 'intended Korean (2026-11-23): the saved location label 현재 위치 shown on the friends\' Home weather'],
  ['app/onboarding/onboarding-flow.tsx', 'intended Korean (user design 2026-11-23, docs/onboarding/design): the friends\' onboarding is written in Korean'],
  ['app/components/v2/save-feedback.tsx', 'intended Korean (user request 2026-11-17): a Korean save button (저장) answers in Korean (저장됨)'],
  ['app/components/v2/attention/attention-screen.tsx', 'intended Korean (user request 2026-11-25): the Mail screen in t(English, Korean) pairs'],
  ['app/components/v2/weekly/weekly-view.tsx', 'intended Korean (user request 2026-11-25): the weekly theme page in t(English, Korean) pairs'],
  ['app/components/v2/tr.tsx', 'intended Korean (user request 2026-11-25): language-following text for server-rendered screens, t(English, Korean) pairs'],
  ['app/search/page.tsx', 'intended Korean (user request 2026-11-25): Search labels as <Tr en ko> pairs'],
  ['app/components/v2/project/project-quick-actions.tsx', 'intended Korean (user request 2026-11-25): the Home project card in t(English, Korean) pairs'],
  ['app/components/v2/calendar/event-editor.tsx', 'intended Korean (user request 2026-11-25): the event form in t(English, Korean) pairs'],
  ['app/components/v2/project/habit-challenge-flow.tsx', 'intended Korean (user request 2026-11-25): the habit challenge set-up'],
  ['app/components/v2/personal-os/habit-ideas.ts', 'Korean habit ideas (starter data shown as choices)'],
  ['lib/integrations/calendar.mjs', 'intended Korean (user screenshot 2026-11-28): Calendar save errors in both languages (CALENDAR_ERRORS / CALENDAR_ERRORS_KO, picked with t(en, ko))'],
  ['app/components/v2/calendar/create-permission.ts', 'Calendar permission reasons in both languages (t(en, ko))'],
  ['app/components/v2/home/thirty-days-home-card.tsx', 'intended Korean (user request 2026-11-12): the 30 Days project card matches its Korean record screen'],
  ['app/components/v2/home/home-todo.tsx', 'intended Korean (user request 2026-11-12): Home 오늘 할 일 matches the Korean 30 Days screens'],
  ['app/home-view.tsx', 'intended Korean (UX-18; 2026-11-24 first-run review): Home section titles and empty states in t(English, Korean) pairs'],
  ['app/components/v2/header-menu.tsx', 'intended Korean (2026-11-24): the top bar "+" menu in t(English, Korean) pairs'],
  ['app/components/v2/project/todo-panel.tsx', 'intended Korean (user request 2026-11-24): project tasks in t(English, Korean) pairs'],
  ['app/components/v2/top-back.tsx', 'intended Korean (user request 2026-11-24): back-button screen names in t(English, Korean) pairs'],
  ['app/components/v2/settings/display-settings.tsx', 'intended Korean (user request 2026-11-24): 내 정보 display rows in t(English, Korean) pairs'],
  ['app/components/v2/mentor/mentor.ts', 'intended Korean (user request 2026-11-25): the mentor lines in English/Korean pairs'],
  ['app/components/v2/project/project-form.tsx', 'intended Korean (2026-11-25): the project form in t(English, Korean) pairs'],
  ['app/components/v2/project/new-project-flow.tsx', 'intended Korean (user request 2026-11-25): new project flow in t(English, Korean) pairs'],
  ['app/components/v2/project/goal-summary.tsx', 'intended Korean (user request 2026-11-25): goal summary in t(English, Korean) pairs'],
  ['app/components/v2/nav-label.tsx', 'intended Korean (user request 2026-11-24): tab labels in Korean unless English is on'],
  ['app/projects/projects-screen.tsx', 'intended Korean (2026-11-24): the Projects add tile in t(English, Korean) pairs'],
  ['app/components/v2/home/home-hero.tsx', 'intended Korean (user reference 2026-11-24): the Home hero greeting, weather and week theme in t(English, Korean) pairs; 용주 is the personal app owner\'s given name'],
  ['app/components/v2/home/start-guide.tsx', 'intended Korean (user request 2026-11-24): the first-run start guide in t(English, Korean) pairs'],
  ['app/components/v2/home/home-editor.tsx', 'intended Korean (2026-11-24): Edit Home in t(English, Korean) pairs, matching its 홈 화면 편집 entry'],
  ['app/components/v2/home/display-settings.ts', 'intended Korean (2026-11-24): Korean names of the Home sections beside the English ones'],
  ['app/components/v2/project/project-order-editor.tsx', 'intended Korean (2026-11-24): Reorder projects in t(English, Korean) pairs'],
  ['app/components/v2/personal-os/thirty-days-misses.tsx', 'intended Korean (2026-11-26): 30 Days missed-reason panel, Korean like the rest of the 30 Days screen'],
  ['app/components/v2/project/goal-cells.tsx', 'intended Korean (2026-11-26): goal progress cell labels in t(English, Korean) pairs'],
  ['app/components/v2/attention/attention-api.ts', 'intended Korean (2026-11-26): mail day groups 오늘 / 어제 / 이번 주 beside the English ones'],
  ['app/components/v2/personal-os/next-round-plan.tsx', 'Bilingual next-round candidate basket, draft status and explicit review/start UI'],
  ['app/components/v2/personal-os/next-round-tile.tsx', 'Bilingual next-round basket insight tile, labels paired through t(English, Korean)'],
  ['app/components/v2/personal-os/thirty-days-report.tsx', 'intended Korean (2026-11-26): 30 Days report and next-cycle setup, Korean like the rest of the 30 Days screen'],
  ['app/components/v2/personal-os/thirty-days-calendar.tsx', 'intended Korean (2026-11-26): 30 Days calendar-density insight, Korean like the rest of the 30 Days screen'],
  ['app/components/v2/personal-os/thirty-days-item-insights.tsx', 'intended Korean (2026-11-29): one habit’s 현황, Korean like the rest of the 30 Days screen'],
  ['app/components/v2/personal-os/item-actions.tsx', 'intended Korean (2026-11-29): the habit ⋮ menu (현황 보기 / 수정 / 삭제), Korean like the rest of the 30 Days screen'],
  ['app/components/v2/personal-os/item-rates.tsx', 'intended Korean (2026-11-29): 항목별 달성률 rows in the 30 Days report, Korean like the rest of the screen'],
  ['app/components/v2/library/library-capture.tsx', 'intended Korean (2026-11-26): material capture as a Korean compose card'],
  ['app/components/v2/life/life-forms.tsx', 'intended Korean (2026-11-26): shared create form messages in t(English, Korean) pairs'],
  ['app/components/v2/date-chip.tsx', 'intended Korean (2026-11-26): date chip labels in t(English, Korean) pairs'],
  ['lib/projects/project-modules.mjs', 'intended Korean (2026-11-26): Korean names and summaries of the project workspaces beside the English ones'],
  ['lib/integrations/weather.mjs', 'intended Korean (user handoff 2026-11-24): Home weather summary, WMO labels, stale and unavailable states must be Korean; settings describeWeather remains English'],
  ['app/components/v2/calendar/home-calendar.tsx', 'intended Korean (2026-11-24 first-run review): Home 오늘 일정 in t(English, Korean) pairs'],
  ['app/components/v2/calendar/home-event-actions.tsx', 'intended Korean (2026-11-29, user: "in the Korean edition these should be Korean"): event edit/delete dialog in t(English, Korean) pairs'],
  ['app/components/v2/calendar/calendar-live.tsx', 'intended Korean (2026-11-29): calendar load and sync notices in t(English, Korean) pairs'],
  ['app/components/v2/attention/home-attention.tsx', 'intended Korean (2026-11-24 first-run review): Home 확인할 메일 in t(English, Korean) pairs'],
  ['app/components/v2/confirm-dialog.tsx', 'intended Korean (user screenshot 2026-11-25): confirmation dialogs in t(English, Korean) pairs'],
  ['app/components/v2/project/project-mail-labels.tsx', 'intended Korean (2026-11-25): the unlink-label confirmation in t(English, Korean) pairs'],
  ['app/components/v2/project/project-workspace.tsx', 'intended Korean (2026-11-25): the delete-note confirmation in t(English, Korean) pairs'],
  ['app/components/v2/project/project-status-manager.tsx', 'intended Korean (2026-11-26): on hold/complete/archived list and banner in t(English, Korean) pairs'],
  ['app/components/v2/project/project-trash.tsx', 'intended Korean (2026-11-26): project delete, undo and trash in t(English, Korean) pairs'],
  ['app/lam-journal/lam-journal-form.tsx', 'intended Korean (2026-11-25): the reload-record confirmation in t(English, Korean) pairs'],
]);
// The scene's completion labels follow the same t(English, Korean) contract as Home.
NOT_UI.set('app/components/v2/home/home-momentum.tsx', 'intended Korean: localized live completion labels in t(English, Korean) pairs');
const NOT_UI_DIRS = ['app/api/', 'app/v2-preview/'];
// Lines that hold source data rather than UI text: Notion document titles linked from the dev log.
const DATA_LINE = /notion\.so\//;

// App-owned modules outside app/ whose strings are shown as UI labels.
const UI_LIBS = [
  'lib/integrations/calendar.mjs', 'lib/integrations/notion-settings.mjs', 'lib/integrations/project-execution.mjs',
  'lib/integrations/weather.mjs', 'lib/integrations/weekly-concept.mjs', 'lib/roadmap/roadmap.mjs', 'lib/projects/project-modules.mjs',
];

function walk(dir) {
  return readdirSync(dir).flatMap(name => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : /\.(tsx|ts|mjs)$/.test(name) ? [path] : [];
  });
}

// Blank out comments while keeping line numbers. Keeps `//` inside strings and URLs (preceded by : " ' ` or \).
export function stripComments(source) {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, m => m.replace(/[^\n]/g, ' '))
    .replace(/\{\/\*[\s\S]*?\*\/\}/g, m => m.replace(/[^\n]/g, ' '))
    .replace(/(^|[^:"'`\\])\/\/.*$/gm, '$1');
}

export function hangulLines(file) {
  return stripComments(readFileSync(file, 'utf8')).split('\n')
    .map((line, i) => ({ line: i + 1, text: line.trim() }))
    .filter(({ text }) => HANGUL.test(text) && !DATA_LINE.test(text));
}

test('stripComments keeps strings and line numbers, drops comments', () => {
  const out = stripComments('const a = "한국어";\n// 주석\n/* 블록\n주석 */ const url = "https://x.y/z";');
  assert.equal(out.split('\n').length, 4);
  assert.match(out, /"한국어"/);
  assert.doesNotMatch(out, /주석|블록/);
  assert.match(out, /https:\/\/x\.y\/z/);
});

test('app-owned UI text has no Hangul (Korean data and source text excluded)', () => {
  const files = [...walk('app'), ...UI_LIBS]
    .filter(f => !NOT_UI.has(f) && !NOT_UI_DIRS.some(d => f.startsWith(d)));
  assert.ok(files.length > 80, `scanned ${files.length} files`);
  const found = files.flatMap(f => hangulLines(f).map(({ line, text }) => `${f}:${line}: ${text.slice(0, 120)}`));
  assert.deepEqual(found, [], `Korean UI text left in app-owned files:\n${found.join('\n')}`);
});

test('the allowlist only names files that exist and still need it', () => {
  for (const [file, reason] of NOT_UI) {
    assert.ok(reason.length > 0);
    let text = '';
    try { text = readFileSync(file, 'utf8'); } catch { continue; } // removed legacy file: nothing to allow
    assert.ok(HANGUL.test(stripComments(text)), `${file} has no Korean any more; remove it from NOT_UI`);
  }
});

test('Korean originals stay Korean: snapshot data and Korean source rendering are untouched', () => {
  // These hold the user's own Korean records and must not be translated by the UI sweep.
  for (const file of ['lib/projects/patent-snapshot.mjs', 'lib/projects/lam-onboarding-snapshot.mjs']) {
    assert.ok(HANGUL.test(readFileSync(file, 'utf8')), `${file} should still contain the original Korean`);
  }
  // Korean server text shown inside the app is marked lang="ko" so it is read correctly.
  assert.match(readFileSync('app/components/v2/project/project-workspace.tsx', 'utf8'), /lang="ko"/);
});
