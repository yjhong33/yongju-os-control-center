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
const loading: [BadgeTone, string] = ["neutral", "Checking"];

/**
 * 연결 한눈에 (UX-04): the site login, Google Calendar, Gmail, Notion and notifications are different things with
 * different permissions. Reads only the existing status endpoints; a missing endpoint is "준비 전", never "연결됨".
 */
export default function ConnectionsSummary() {
  const calendar = useProbe("/api/calendar/status"), gmail = useProbe("/api/gmail/status"), notion = useProbe("/api/notion/connection"), reminders = useProbe("/api/project-programs/reminders"), alerts = useProbe("/api/project-programs/alerts");
  const cal: [BadgeTone, string] = calendar.phase === "loading" ? loading : calendar.phase !== "ready" ? ["danger", "Check failed"] : (() => { const s = String(calendar.data!.state); return s === "connected" ? (calendar.data!.readOnly ? ["unverified", "Connected · read-only"] : ["done", "Connected"]) : s === "cached" ? ["unverified", "Out of date"] : s === "error" ? ["danger", "Needs attention"] : calendar.data!.configured === false ? ["neutral", "Not set up on server"] : ["unverified", "Not connected"]; })() as [BadgeTone, string];
  const gm: [BadgeTone, string] = gmail.phase === "loading" ? loading : gmail.phase === "missing" ? ["unverified", "Not connected · server not ready"] : gmail.phase === "error" ? ["danger", "Check failed"] : (() => { const s = String(gmail.data!.state); return s === "connected" ? ["done", "Connected"] : s === "authorized_read_pending" ? ["unverified", "Authorized"] : s === "cached" ? ["unverified", "Earlier read"] : s === "error" ? ["danger", "Needs attention"] : gmail.data!.configured === false ? ["neutral", "Not set up on server"] : ["unverified", "Not connected"]; })() as [BadgeTone, string];
  const no: [BadgeTone, string] = notion.phase === "loading" ? loading : notion.phase !== "ready" ? ["danger", "Check failed"] : notion.data!.transport === "live" ? ["done", "Live"] : notion.data!.transport === "mock" ? ["sample", "Mock · not real"] : ["unverified", "Not connected"];
  // 알림: in-app only. A registered schedule is not "on" until the server has recorded a successful run.
  const rs = reminders.data?.settings as { lastSuccessAt?: number | null; lastFailureCode?: string | null } | undefined;
  const unread = Array.isArray(alerts.data?.items) ? (alerts.data!.items as unknown[]).length : 0;
  const al: [BadgeTone, string] = reminders.phase === "loading" ? loading : reminders.phase !== "ready" ? ["danger", "Check failed"] : !reminders.data!.active || !rs?.lastSuccessAt ? ["unverified", "Not run yet"] : rs.lastFailureCode ? ["danger", "Last check failed"] : ["done", `Checked ${new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "Asia/Seoul" }).format(rs.lastSuccessAt)}`];
  const alWhat = `In-app alerts for changes to saved official notices and confirmed deadlines. No phone push.${unread ? ` ${unread} unread.` : ""}`;
  const rows: Array<{ icon: typeof Mail; name: string; what: string; badge: [BadgeTone, string]; href?: string }> = [
    { icon: KeyRound, name: "Google sign-in", what: "Used to sign in to this site. No mail or calendar access.", badge: ["done", "Signed in"] },
    { icon: CalendarDays, name: "Google Calendar", what: "View and save events in your primary calendar", badge: cal, href: "#gcal-h" },
    { icon: Mail, name: "Gmail", what: "Read-only import of mail from labels you choose, linked to projects", badge: gm, href: "#gmail-projects-h" },
    { icon: NotebookTabs, name: "Notion", what: "Manual project updates; grant feed status in Grants", badge: no, href: "#notion-h" },
    { icon: Bell, name: "Alerts", what: alWhat, badge: al },
  ];
  return <section className="v2-panel v2-conn-summary" aria-label="Connections at a glance">
    <ul className="v2-conn-list">{rows.map(r => <li key={r.name}>
      <r.icon size={18} aria-hidden="true" className="v2-conn-icon" />
      <span className="v2-row-main"><span className="v2-row-title">{r.href ? <a href={r.href}>{r.name}</a> : r.name}</span><span className="v2-meta">{r.what}</span></span>
      <StatusBadge tone={r.badge[0]}>{r.badge[1]}</StatusBadge>
    </li>)}</ul>
  </section>;
}
