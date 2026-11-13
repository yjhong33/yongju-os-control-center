"use client";
import dynamic from "next/dynamic";
import ShellSkeleton from "./components/v2/shell-skeleton";
import LaunchScreen, { launch } from "./components/v2/launch-screen";
import { primePrivateReads } from "./components/v2/private-read";
import { refreshProjects } from "./components/v2/project/project-store";
import { refreshDisplaySettings } from "./components/v2/home/display-settings";
import { homeReadUrls } from "./home-reads";
import { primeHomeTodo } from "./components/v2/home/home-todo";

// UX-15: start Home's first reads while the screen's code downloads (they used to wait for it, then for the first
// render). Browser only; each primed read is used once by the screen and nothing settled is kept.
if (typeof window !== "undefined") { primePrivateReads(homeReadUrls()); primeHomeTodo(); void refreshProjects(); void refreshDisplaySettings(); }

const Screen = dynamic(() => import("./home-screen"), {
  ssr: false,
  // UX-26: a cold start shows the Curlio start screen; later in-app loads (and errors) show the shell skeleton.
  loading: ({error, retry}) => error || launch.done ? <ShellSkeleton active="home" error={error} retry={retry} /> : <LaunchScreen />,
});
export default function Deferred({refreshKey}:{refreshKey:number}) { return <Screen refreshKey={refreshKey} />; }
