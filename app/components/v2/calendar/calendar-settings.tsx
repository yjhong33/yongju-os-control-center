"use client";

import { useEffect, useMemo, useState } from "react";
import { StatusBadge, type BadgeTone } from "../ui";
import { CALENDAR_STATE, CalendarApiError, addDays, createCalendarHttpSource, describeCalendarError } from "@/lib/integrations/calendar.mjs";

type Status = { canEdit?: boolean; readOnly?: boolean; canCreate?: boolean; manualCreateEnabled?: boolean; canSelectCalendar?: boolean; needsCalendarSelectionAuthorization?: boolean; needsReauthorization?: boolean; state: keyof typeof CALENDAR_STATE; configured: boolean; canWrite: boolean; lastSuccessAt: string | null; failure: string | null; source: string };

/** 설정 › Google Calendar: 상태, OAuth 연결 진입(사용자 동의), 수동 동기화, 연결 해제(확인). Foreground sync every five minutes. */
export default function CalendarSettings({ todayIso }: { todayIso: string }) {
  const source = useMemo(() => createCalendarHttpSource(), []);
  const [status, setStatus] = useState<Status | null>(null);
  const [note, setNote] = useState<{ text: string; error?: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [attempt, setAttempt] = useState(0);
  // UX-12: back from Google's consent screen (/settings?calendar=connected), say what was actually granted — only after the
  // server's status has been re-read. Never "can add events" from the return URL alone.
  const [returned, setReturned] = useState(() => typeof window !== "undefined" && new URL(window.location.href).searchParams.get("calendar") === "connected");
  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.get("calendar") !== "connected") return;
    url.searchParams.delete("calendar"); window.history.replaceState(window.history.state, "", url);
  }, []);
  const shownNote = note ?? (returned ? { text: "Back from Google. Checking the access that was actually granted…" } : null);
  useEffect(() => {
    let alive = true;
    source.status().then((s: Status) => {
      if (!alive) return;
      setStatus(s);
      if (returned) {
        setReturned(false);
        const linked = ["connected", "cached", "configured"].includes(s.state);
        setNote(!linked ? { text: "Google Calendar isn’t connected. Nothing changed; you can try again.", error: true }
          : s.canCreate ? { text: "Google Calendar connected · you can add events." }
          : { text: "Google Calendar connected · read only. Adding events wasn’t granted; use “Grant calendar access” to try again." });
      }
    }, () => { if (alive) setNote({ text: "Couldn’t load Calendar status.", error: true }); });
    return () => { alive = false; };
  }, [source, attempt, returned]);

  useEffect(() => {
    const refresh = () => setAttempt(n => n + 1);
    window.addEventListener('focus', refresh);window.addEventListener('yongju-calendar-refresh', refresh);
    return () => {window.removeEventListener('focus', refresh);window.removeEventListener('yongju-calendar-refresh', refresh);};
  }, []);

  const run = (task: () => Promise<unknown>, done: string) => {
    setBusy(true); setNote(null);
    task().then(() => setNote({ text: done }), (e: unknown) => setNote({ text: describeCalendarError(e instanceof CalendarApiError ? e.code : "request_failed"), error: true }))
      .finally(() => { setBusy(false); setAttempt(n => n + 1); });
  };

  const state = status ? CALENDAR_STATE[status.state] ?? CALENDAR_STATE.error : null;
  const connected = status?.state === "connected" || status?.state === "cached" || status?.state === "configured";
  return (
    <section className="v2-panel" aria-labelledby="gcal-h">
      <div className="v2-settings-card-head">
        <h2 id="gcal-h" className="v2-h2">Google Calendar</h2>
        {/* One access badge (UX-12): not set up / not connected (or error) / reconnect needed / read only / can add events. */}
        {status && <StatusBadge tone={(!status.configured ? "neutral" : !connected ? state!.tone : status.canCreate ? "done" : status.needsReauthorization ? "deadline" : "unverified") as BadgeTone}>
          {!status.configured ? "Unavailable" : !connected ? state!.label : status.canCreate ? status.canEdit ? "Connected · can add and edit events" : "Connected · can add events" : status.needsReauthorization ? "Connected · reconnect to add events" : "Connected · read only"}</StatusBadge>}
      </div>
      {connected && <p className="v2-meta" style={{ margin: 0 }}>Last sync {status?.lastSuccessAt ? new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Seoul", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(status.lastSuccessAt)) : "never"}{status?.source === "local_fixture" ? " · sample data (not real Google)" : ""}</p>}
      {status?.failure && <p className="v2-alert v2-alert-danger" role="alert" style={{ margin: 0 }}>{describeCalendarError(status.failure)}</p>}
      <div className="v2-form-actions">
        {connected && status?.configured && status.manualCreateEnabled && status.needsCalendarSelectionAuthorization && <a href={source.selectionConnectUrl} className="v2-btn v2-btn-soft">Choose calendars and grant access</a>}
        {status?.configured && (!connected || status.needsReauthorization) && <a href={source.connectUrl} className="v2-btn v2-btn-primary">{status?.needsReauthorization ? "Reconnect Google Calendar" : "Connect with Google"}</a>}
        {!status?.configured && <button type="button" className="v2-btn" disabled>Connect with Google</button>}
        {connected && <button type="button" className="v2-btn" disabled={busy} onClick={() => run(() => source.sync(addDays(todayIso, -7), addDays(todayIso, 60)), "Synced.")}>{busy ? "Syncing…" : "Sync now"}</button>}
        {connected && !confirm && <button type="button" className="v2-btn v2-btn-danger-text" disabled={busy} onClick={() => setConfirm(true)}>Disconnect…</button>}
      </div>
      {confirm && (
        <div className="v2-alert v2-alert-info" role="alertdialog" aria-labelledby="gcal-disc">
          <strong id="gcal-disc">Disconnect Google Calendar?</strong> Saved records stay.
          <div className="v2-settings-choices"><button type="button" className="v2-btn" autoFocus onClick={() => setConfirm(false)}>Cancel</button><button type="button" className="v2-btn v2-btn-danger" onClick={() => { setConfirm(false); run(() => source.disconnect(), "Disconnected. Records are kept."); }}>Disconnect</button></div>
        </div>
      )}
      <span aria-live="polite" className="v2-meta" style={{ color: shownNote?.error ? "var(--v2-danger)" : undefined }}>{shownNote?.text}</span>
    </section>
  );
}
