import { Bot, Gauge, Layers3, NotebookPen } from "lucide-react";

export const NAV_ITEMS = [
  { key: "home", href: "/", mobileLabel: "홈", sidebarLabel: "Mission Control", icon: Gauge },
  { key: "workroom", href: "/workroom", mobileLabel: "작업실", sidebarLabel: "AI 작업실", icon: Bot },
  { key: "life", href: "/life", mobileLabel: "프로젝트", sidebarLabel: "프로젝트", icon: Layers3 },
  { key: "lam", href: "/lam-journal", mobileLabel: "학습일지", sidebarLabel: "Lam 학습일지", icon: NotebookPen },
] as const;

export type NavKey = (typeof NAV_ITEMS)[number]["key"];
