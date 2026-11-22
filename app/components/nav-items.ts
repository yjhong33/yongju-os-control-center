import { Bot, Gauge, Layers3, NotebookPen, Settings, type LucideIcon } from "lucide-react";
import type { AppConfig } from "@/lib/app/config";

const ALL_NAV_ITEMS = [
  { key: "home", href: "/", mobileLabel: "홈", sidebarLabel: "Mission Control", icon: Gauge },
  { key: "workroom", href: "/workroom", mobileLabel: "작업실", sidebarLabel: "AI 작업실", icon: Bot },
  { key: "life", href: "/life", mobileLabel: "나의 삶", sidebarLabel: "나의 삶", icon: Layers3 },
  { key: "lam", href: "/lam-journal", mobileLabel: "학습일지", sidebarLabel: "Lam 학습일지", icon: NotebookPen },
  { key: "settings", href: "/settings", mobileLabel: "설정", sidebarLabel: "설정", icon: Settings },
] as const;

export type NavKey = (typeof ALL_NAV_ITEMS)[number]["key"];
export type NavItem = { key: NavKey; href: string; mobileLabel: string; sidebarLabel: string; icon: LucideIcon };

/** Sidebar: every page the edition offers. Personal keeps its original four; service drops the workroom and adds settings. */
export function sidebarItems(config: AppConfig): NavItem[] {
  const service = config.edition === "service";
  return ALL_NAV_ITEMS.filter((item) => (item.key === "workroom" ? config.features.workroom : item.key === "settings" ? service : true)).map((item) => ({
    ...item,
    sidebarLabel: item.key === "home" && config.edition === "service" ? "홈" : item.key === "lam" ? config.learningLabel : item.sidebarLabel,
  }));
}

/** Mobile tab bar: four tabs. The personal edition keeps its original tabs; the service edition swaps the workroom for settings. */
export function mobileItems(config: AppConfig): NavItem[] {
  return sidebarItems(config);
}
