"use client";
import dynamic from "next/dynamic";
import ShellSkeleton from "./components/v2/shell-skeleton";
import { LaunchHold, LaunchRelease, launch } from "./components/v2/launch-screen";
import { PrivateReadError, primePrivateReads, primePrivateReadsFrom } from "./components/v2/private-read";
import { refreshProjects } from "./components/v2/project/project-store";
import { refreshDisplaySettings } from "./components/v2/home/display-settings";
import { HOME_URLS, kstToday, setHomeBootThirtyDays } from "./home-reads";
import { primeHomeTodo } from "./components/v2/home/home-todo";
import { takeStartTarget } from "./components/v2/settings/preferences";
import StartRedirect from "./components/v2/settings/start-redirect";

// UX-15: start Home's first reads while the screen's code downloads (they used to wait for it, then for the first
// render). Browser only; priming and tab-memory reuse follow private-read.tsx.
// Home bootstrap (2026-11-20, HOME-BOOTSTRAP-01): life, tasks, Attention, the week theme and 30 Days use
// two independent requests, with Life on the critical path; Calendar is read separately. Failed sections fall back.
// Settings › Open app to (2026-11-22): a cold open of "/" goes to the chosen screen instead; Home's reads are not started.
const startTarget = takeStartTarget();
if (typeof window !== "undefined" && !startTarget) {
  const today = kstToday();
  type Boot = { life?: unknown; tasks?: unknown; attention?: unknown; week?: unknown; thirtyDays?: unknown; errors?: Record<string, string> };
  const readBoot = (sections: string): Promise<Boot> => fetch(`/api/home/bootstrap?date=${today}&sections=${sections}`, { cache: "no-store", credentials: "same-origin", redirect: "error" })
    .then(async r => { if (!r.ok) { void r.body?.cancel().catch(() => undefined); throw new PrivateReadError(r.status); } return await r.json() as Boot; });
  // Life unlocks the first screen. Optional mail/challenge work must not hold it behind a slow section.
  const critical = readBoot("life");
  const secondary = readBoot("tasks,attention,week,thirtyDays");
  void critical.catch(() => undefined); void secondary.catch(() => undefined);
  primePrivateReadsFrom(critical, { life: HOME_URLS.life });
  primePrivateReadsFrom(secondary, { tasks: HOME_URLS.tasks, attention: HOME_URLS.attention, week: HOME_URLS.week(today) });
  primePrivateReads([HOME_URLS.calendar(today)]);
  const thirty = secondary.then(b => ({ section: (b.thirtyDays ?? null) as never, failed: Boolean(b.errors?.thirtyDays) }));
  void thirty.catch(() => undefined);
  setHomeBootThirtyDays(thirty);
  primeHomeTodo(thirty);
  void refreshProjects(); void refreshDisplaySettings();
}

const Screen = dynamic(() => import("./home-screen"), {
  ssr: false,
  // UX-26: a cold start shows the start screen (LaunchHold below, over an empty page); later in-app loads and errors
  // show the shell skeleton, and an error releases the start screen.
  loading: ({error, retry}) => error ? <><ShellSkeleton active="home" error={error} retry={retry} /><LaunchRelease /></> : launch.done ? <ShellSkeleton active="home" /> : null,
});
export default function Deferred({refreshKey}:{refreshKey:number}) { return <>{startTarget ? <StartRedirect href={startTarget} /> : <Screen refreshKey={refreshKey} />}<LaunchHold /></>; }
