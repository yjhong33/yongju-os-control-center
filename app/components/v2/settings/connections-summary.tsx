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
  const calendar = useProbe("/api/calendar/status"), gmail = useProbe("/api/gmail/status"), notion = useProbe("/api/notion/connection"), reminders = useProbe("/api/project-programs/reminders"), alerts = useProbe("/api/project-programs/alerts");
  const cal: [BadgeTone, string] = calendar.phase === "loading" ? loading : calendar.phase !== "ready" ? ["danger", "확인 실패"] : (() => { const s = String(calendar.data!.state); return s === "connected" ? (calendar.data!.readOnly ? ["unverified", "연결됨 · 읽기 전용"] : ["done", "연결됨"]) : s === "cached" ? ["unverified", "오래된 기준"] : s === "error" ? ["danger", "확인 필요"] : calendar.data!.configured === false ? ["neutral", "서버 설정 없음"] : ["unverified", "미연결"]; })() as [BadgeTone, string];
  const gm: [BadgeTone, string] = gmail.phase === "loading" ? loading : gmail.phase === "missing" ? ["unverified", "미연결 · 서버 준비 전"] : gmail.phase === "error" ? ["danger", "확인 실패"] : (() => { const s = String(gmail.data!.state); return s === "connected" ? ["done", "읽기 확인됨"] : s === "authorized_read_pending" ? ["unverified", "동의 완료"] : s === "cached" ? ["unverified", "이전 읽기"] : s === "error" ? ["danger", "확인 필요"] : gmail.data!.configured === false ? ["neutral", "서버 설정 없음"] : ["unverified", "미연결"]; })() as [BadgeTone, string];
  const no: [BadgeTone, string] = notion.phase === "loading" ? loading : notion.phase !== "ready" ? ["danger", "확인 실패"] : notion.data!.transport === "live" ? ["done", "실제 연결"] : notion.data!.transport === "mock" ? ["sample", "모의 연결 · 실제 아님"] : ["unverified", "미연결"];
  // 알림: in-app only. A registered schedule is not "on" until the server has recorded a successful run.
  const rs = reminders.data?.settings as { lastSuccessAt?: number | null; lastFailureCode?: string | null } | undefined;
  const unread = Array.isArray(alerts.data?.items) ? (alerts.data!.items as unknown[]).length : 0;
  const al: [BadgeTone, string] = reminders.phase === "loading" ? loading : reminders.phase !== "ready" ? ["danger", "확인 실패"] : !reminders.data!.active || !rs?.lastSuccessAt ? ["unverified", "예약 확인 실행 전"] : rs.lastFailureCode ? ["danger", "최근 확인 실패"] : ["done", `최근 확인 ${new Intl.DateTimeFormat("ko-KR", { month: "numeric", day: "numeric", timeZone: "Asia/Seoul" }).format(rs.lastSuccessAt)}`];
  const alWhat = `저장한 공식 공고의 변경·확인된 마감을 앱 안에서 알려 줍니다. 휴대전화 푸시는 없습니다.${unread ? ` 읽지 않은 알림 ${unread}건.` : ""}`;
  const rows: Array<{ icon: typeof Mail; name: string; what: string; badge: [BadgeTone, string]; href?: string }> = [
    { icon: KeyRound, name: "Google 로그인", what: "이 사이트에 들어오는 용도. 메일·일정 권한은 없습니다.", badge: ["done", "로그인됨"] },
    { icon: CalendarDays, name: "Google Calendar", what: "기본 캘린더 일정 보기·저장", badge: cal, href: "#gcal-h" },
    { icon: Mail, name: "Gmail", what: "직접 고른 라벨의 메일만 읽기 전용으로 가져와 프로젝트에 연결", badge: gm, href: "#gmail-projects-h" },
    { icon: NotebookTabs, name: "Notion", what: "프로젝트 값 수동 반영", badge: no, href: "#notion-h" },
    { icon: Bell, name: "알림", what: alWhat, badge: al },
  ];
  return <section className="v2-panel v2-conn-summary" aria-label="연결 한눈에">
    <ul className="v2-conn-list">{rows.map(r => <li key={r.name}>
      <r.icon size={18} aria-hidden="true" className="v2-conn-icon" />
      <span className="v2-row-main"><span className="v2-row-title">{r.href ? <a href={r.href}>{r.name}</a> : r.name}</span><span className="v2-meta">{r.what}</span></span>
      <StatusBadge tone={r.badge[0]}>{r.badge[1]}</StatusBadge>
    </li>)}</ul>
  </section>;
}
