"use client";
import { useT } from "./settings/preferences";

/** Tab and sidebar labels follow the language setting (2026-11-24, user: "하단 탭 한글은 한글로"). */
const KO: Record<string, string> = { search: "검색", signout: "로그아웃", home: "홈", calendar: "일정", attention: "메일", projects: "프로젝트", settings: "내 정보" };
export default function NavLabel({ k, en }: { k: string; en: string }) {
  const t = useT();
  return <>{t(en, KO[k] ?? en)}</>;
}
