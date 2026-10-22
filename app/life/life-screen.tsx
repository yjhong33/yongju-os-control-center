"use client";
import { useEffect } from "react";
import AppShell from "@/app/components/v2/app-shell";

/** Old /life URL (UX-02): projects moved to /projects, 영역·목표 to 설정 › 추가 관리, 발자취 메모 to 설정 › 기록 관리. */
export function lifeTarget(href: string) {
  const url = new URL(href);
  const tab = url.searchParams.get("tab") ?? url.hash.replace("#", "");
  if (tab === "goals") return "/settings#goals";
  if (tab === "footsteps") return "/#tasks-notes"; // UX-12: earlier notes live in Tasks
  const project = url.searchParams.get("project");
  if (project) return `/projects?id=${encodeURIComponent(project)}`;
  return url.searchParams.get("new") === "project" ? "/projects?new=1" : "/projects";
}

export default function LifeScreen() {
  useEffect(() => { window.location.replace(lifeTarget(window.location.href)); }, []);
  return <AppShell active="projects"><p role="status">Opening Projects…</p></AppShell>;
}
