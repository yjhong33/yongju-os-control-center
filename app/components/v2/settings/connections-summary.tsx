"use client";
import { useEffect, useState } from "react";
import { Bell, CalendarDays, KeyRound, Mail, NotebookTabs } from "lucide-react";
import { StatusBadge, type BadgeTone } from "../ui";

type Probe = { phase: "loading" | "missing" | "error" | "ready"; data?: Record<string, unknown> };
function useProbe(url: string): Probe {
  const [p, setP] = useState<Probe>({ phase: "loading" });
  useEffect(() => {
    let alive = true;
    fetch(url, { cache: "no-store", credentials: "same-origin" }).then(async r => { if (!alive) return; if (r.status === 404) return setP({ phase: "missing" }); const d = await r.json().catch(() => null) as Record<string, unknown> | null; setP(r.ok && d ? { phase: "ready", data: d } : { phase: "error" }); }, () => { if (alive) setP({ phase: "error" }); });
    return () => { alive = false; };
  }, [url]);
  return p;
}
const loading: [BadgeTone, string] = ["neutral", "확인 중"];

/**
 * 연결 한눈에 (UX-04): the site login, Google Calendar, Gmail, Notion and notifications are different things with
 * different permissions. Reads only the existing status endpoints; a missing endpoint is "준비 전", never "연결됨".
 */
export default function ConnectionsSummary() {
  const calendar = useProbe("/api/calendar/status"), gmail = useProbe("/api/gmail/status"), notion = useProbe("/api/notion/connection");
  const cal: [BadgeTone, string] = calendar.phase === "loading" ? loading : calendar.phase !== "ready" ? ["danger", "확인 실패"] : (() => { const s = String(calendar.data!.state); return s === "connected" ? (calendar.data!.readOnly ? ["unverified", "연결됨 · 읽기 전용"] : ["done", "연결됨"]) : s === "cached" ? ["unverified", "오래된 기준"] : s === "error" ? ["danger", "확인 필요"] : calendar.data!.configured === false ? ["neutral", "서버 설정 없음"] : ["unverified", "미연결"]; })() as [BadgeTone, string];
  const gm: [BadgeTone, string] = gmail.phase === "loading" ? loading : gmail.phase === "missing" ? ["unverified", "미연결 · 서버 준비 전"] : gmail.phase === "error" ? ["danger", "확인 실패"] : (() => { const s = String(gmail.data!.state); return s === "connected" ? ["done", "읽기 확인됨"] : s === "authorized_read_pending" ? ["unverified", "연결됨 · 아직 가져오지 않음"] : s === "cached" ? ["unverified", "이전 읽기"] : s === "error" ? ["danger", "확인 필요"] : gmail.data!.configured === false ? ["neutral", "서버 설정 없음"] : ["unverified", "미연결"]; })() as [BadgeTone, string];
  const no: [BadgeTone, string] = notion.phase === "loading" ? loading : notion.phase !== "ready" ? ["danger", "확인 실패"] : notion.data!.transport === "live" ? ["done", "실제 연결"] : notion.data!.transport === "mock" ? ["sample", "모의 연결 · 실제 아님"] : ["unverified", "미연결"];
  const rows: Array<{ icon: typeof Mail; name: string; what: string; badge: [BadgeTone, string]; href?: string }> = [
    { icon: KeyRound, name: "Google 로그인", what: "이 사이트에 들어오는 용도. 메일·일정 권한은 없습니다.", badge: ["done", "로그인됨"] },
    { icon: CalendarDays, name: "Google Calendar", what: "기본 캘린더 일정 보기·저장", badge: cal, href: "#gcal-h" },
    { icon: Mail, name: "Gmail", what: "수업 메일 읽기 전용 가져오기 (Study·Daily → Lam 온보딩)", badge: gm, href: "#gmail-h" },
    { icon: NotebookTabs, name: "Notion", what: "프로젝트 값 수동 반영", badge: no, href: "#notion-h" },
    { icon: Bell, name: "알림", what: "정기 확인·리마인드와 휴대전화 푸시는 아직 없습니다.", badge: ["neutral", "없음"] },
  ];
  return <section className="v2-panel v2-conn-summary" aria-label="연결 한눈에">
    <ul className="v2-conn-list">{rows.map(r => <li key={r.name}>
      <r.icon size={18} aria-hidden="true" className="v2-conn-icon" />
      <span className="v2-row-main"><span className="v2-row-title">{r.href ? <a href={r.href}>{r.name}</a> : r.name}</span><span className="v2-meta">{r.what}</span></span>
      <StatusBadge tone={r.badge[0]}>{r.badge[1]}</StatusBadge>
    </li>)}</ul>
  </section>;
}
