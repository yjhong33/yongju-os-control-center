"use client";
import ShellSkeleton from "./components/v2/shell-skeleton";
import LaunchScreen, { launch } from "./components/v2/launch-screen";
import { useCallback, useState } from "react";
import type { HomeTask } from "./components/v2/project/project-quick-actions";
import { HOME_URLS } from "./home-reads";
import HomeView from "./home-view";
import AppShell from "./components/v2/app-shell";
import { usePrivateRead, PrivateReadState } from "./components/v2/private-read";
import { useDisplaySettings } from "./components/v2/home/display-settings";
export type HomeData = {
 life: { executionAvailable?: boolean; domains:Array<{id:string;name:string;archivedAt:string|null}>; goals:Array<{id:string;title:string;targetDate:string|null;status:string;provenance:string}>; projects:Array<{id:string;title:string;goalId:string|null;status:string;archivedAt:string|null;provenance:string;nextAction?:string|null;plannedOn?:string|null;execution?:{openCount:number;doneCount:number;blockedCount:number;overdueCount:number;nextStepTitle:string|null;nextStepDueOn:string|null;lastActivityAt:string|null}}>; journal:Array<{id:string;occurredAt:string;title:string;body:string;provenance:string;createdAt?:string}> };
 lamEntries:Array<{id:string;topic:string;studyDate:string;dayNumber:number|null;reviewDate:string|null;createdAt:string;provenance:string}>;
};
export type LibraryItem = {id:string;kind:string;title:string;receivedOn:string;arrivalAt?:number|string|null;readAt:string|null;confirmed:boolean;confirmedAt:string|null;provenance:string;sourceService?:string|null;sourceRef?:string|null;originalUrl?:string|null;snippet?:string|null;sourceKind?:string;messageId?:string;threadId?:string;sender?:string;senderEmail?:string;category?:string;priorityScore?:number;confidence?:number;reason?:string;pinned?:boolean;gmailReadState?:string};
/** GET /api/library?view=attention (MAIL-CONFIRM): this week's non-archived materials, newest first, one page, and the summary of the whole cohort. */
export type AttentionData = {items:LibraryItem[];summary:{unconfirmed:number;confirmed:number;total:number};page:{limit:number;offset:number;hasMore:boolean}};
export type GmailAttentionData = AttentionData & {state:string;sync:{lastAttemptAt:number|null;lastSuccessAt:number|null;failureCode:string|null;backfillComplete:boolean;moreAvailable:boolean;nextAllowedAt:number|null;scope:string}};
/**
 * UX-15: Home appears once its first reads are in (they start with the screen's code, see home-deferred). Until then the
 * shell frame shows (UX-26: on a cold start, the Curlio start screen instead). A later refresh keeps the current screen (no flash back to loading);
 * a failed read shows its own retry. Open tasks come from one GET /api/tasks?status=open for all projects (no per-project
 * requests); if only that read fails, cards fall back to each project's next action.
 */
export default function HomeScreen({refreshKey}:{refreshKey:number}) {
 const life = usePrivateRead<HomeData>(HOME_URLS.life, refreshKey);
 const library = usePrivateRead<AttentionData>(HOME_URLS.library, refreshKey);
 const gmailAttention = usePrivateRead<GmailAttentionData>(HOME_URLS.gmailAttention, refreshKey);
 const tasks = usePrivateRead<{items:HomeTask[]}>(HOME_URLS.tasks, refreshKey);
 // UX-26: on a cold start the start screen stays until Home's first data is in, then fades over the ready Home.
 const [launching, setLaunching] = useState(() => !launch.done);
 const gone = useCallback(() => setLaunching(false), []);
 // UX-18: wait for the first display-settings answer too (ready or not), so cards never jump from the default order to the
 // saved one after Home appears.
 const layout = useDisplaySettings();
 const layoutPending = layout.phase === "idle" || layout.phase === "loading";
 if ((!life.data && life.loading) || layoutPending) return launching ? <LaunchScreen /> : <ShellSkeleton active="home" />;
 const cover = launching && <LaunchScreen leaving onGone={gone} />;
 if (!life.data) return <>{cover}<AppShell active="home"><PrivateReadState read={life} /></AppShell></>;
 // UX-19: a failed attention read (e.g. 503 schema_required before the confirmation column exists) no longer blanks Home;
 // Needs Attention shows its own error and retry, and nothing pretends to be confirmed or empty.
 return <>{cover}<HomeView life={life.data.life} lamEntries={life.data.lamEntries} attention={library.data} gmailAttention={gmailAttention.data} gmailAttentionError={gmailAttention.error} retryGmailAttention={gmailAttention.retry} attentionError={library.error} retryAttention={library.retry} tasks={tasks.data?.items ?? null} tasksFailed={Boolean(tasks.error)} retryTasks={tasks.retry} tasksLoading={tasks.loading && !tasks.data} /></>;
}
