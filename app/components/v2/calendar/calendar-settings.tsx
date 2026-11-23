"use client";

import { useEffect, useMemo, useState } from "react";
import { StatusBadge, type BadgeTone } from "../ui";
import { useT } from "../settings/preferences";
import { CALENDAR_STATE, CalendarApiError, addDays, createCalendarHttpSource, describeCalendarError } from "@/lib/integrations/calendar.mjs";
import { dateLocale } from "../../../../lib/ui-locale.mjs";

type Status = { canEdit?: boolean; readOnly?: boolean; canCreate?: boolean; manualCreateEnabled?: boolean; canSelectCalendar?: boolean; needsCalendarSelectionAuthorization?: boolean; needsReauthorization?: boolean; state: keyof typeof CALENDAR_STATE; configured: boolean; canWrite: boolean; lastSuccessAt: string | null; failure: string | null; source: string };

/** 설정 › Google Calendar: 상태, OAuth 연결 진입(사용자 동의), 수동 동기화, 연결 해제(확인). Foreground sync every five minutes. */
export default function CalendarSettings({ todayIso }: { todayIso: string }) {
  const source = useMemo(() => createCalendarHttpSource(), []);
  const t = useT();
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
  const shownNote = note ?? (returned ? { text: t("Back from Google. Checking the access that was actually granted…", "Google에서 돌아왔어요. 실제로 허용된 권한을 확인하는 중…") } : null);
  useEffect(() => {
    let alive = true;
    source.status().then((s: Status) => {
      if (!alive) return;
      setStatus(s);
      if (returned) {
        setReturned(false);
        const linked = ["connected", "cached", "configured"].includes(s.state);
        setNote(!linked ? { text: t("Google Calendar isn’t connected. Nothing changed; you can try again.", "Google 캘린더가 연결되지 않았어요. 바뀐 것은 없어요. 다시 시도할 수 있어요."), error: true }
          : s.canCreate ? { text: t("Google Calendar connected · you can add events.", "Google 캘린더 연결됨 · 일정을 추가할 수 있어요.") }
          : { text: t("Google Calendar connected · read only. Adding events wasn’t granted; use “Grant calendar access” to try again.", "Google 캘린더 연결됨 · 읽기 전용이에요. 일정 추가 권한이 허용되지 않았어요.") });
      }
    }, () => { if (alive) setNote({ text: t("Couldn’t load Calendar status.", "캘린더 상태를 불러오지 못했어요."), error: true }); });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- t only changes the words; it must not re-read the status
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
        <h2 id="gcal-h" className="v2-h2">{t("Google Calendar", "Google 캘린더")}</h2>
        {/* One access badge (UX-12): not set up / not connected (or error) / reconnect needed / read only / can add events. */}
        {status && <StatusBadge tone={(!status.configured ? "neutral" : !connected ? state!.tone : status.canCreate ? "done" : status.needsReauthorization ? "deadline" : "unverified") as BadgeTone}>
          {!status.configured ? t("Unavailable", "사용 불가") : !connected ? t(state!.label, status.state === "not_connected" ? "연결 안 됨" : state!.label) : status.canCreate ? status.canEdit ? t("Connected · can add and edit events", "연결됨 · 일정 추가·수정 가능") : t("Connected · can add events", "연결됨 · 일정 추가 가능") : status.needsReauthorization ? t("Connected · reconnect to add events", "연결됨 · 일정을 추가하려면 다시 연결") : t("Connected · read only", "연결됨 · 읽기 전용")}</StatusBadge>}
      </div>
      {connected && <p className="v2-meta" style={{ margin: 0 }}>{t("Last sync", "마지막 동기화")} {status?.lastSuccessAt ? new Intl.DateTimeFormat(dateLocale(), { timeZone: "Asia/Seoul", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(status.lastSuccessAt)) : t("never", "없음")}{status?.source === "local_fixture" ? " · sample data (not real Google)" : ""}</p>}
      {status?.failure && <p className="v2-alert v2-alert-danger" role="alert" style={{ margin: 0 }}>{describeCalendarError(status.failure)}</p>}
      <div className="v2-form-actions">
        {connected && status?.configured && status.manualCreateEnabled && status.needsCalendarSelectionAuthorization && <a href={source.selectionConnectUrl} className="v2-btn v2-btn-soft">{t("Choose calendars and grant access", "캘린더 고르고 권한 주기")}</a>}
        {status?.configured && (!connected || status.needsReauthorization) && <a href={source.connectUrl} className="v2-btn v2-btn-primary">{status?.needsReauthorization ? t("Reconnect Google Calendar", "Google 캘린더 다시 연결") : t("Connect with Google", "Google로 연결")}</a>}
        {!status?.configured && <button type="button" className="v2-btn" disabled>{t("Connect with Google", "Google로 연결")}</button>}
        {connected && <button type="button" className="v2-btn" disabled={busy} onClick={() => run(() => source.sync(addDays(todayIso, -7), addDays(todayIso, 60)), t("Synced.", "동기화했어요."))}>{busy ? t("Syncing…", "동기화 중…") : t("Sync now", "지금 동기화")}</button>}
        {connected && !confirm && <button type="button" className="v2-btn v2-btn-danger-text" disabled={busy} onClick={() => setConfirm(true)}>{t("Disconnect…", "연결 해제…")}</button>}
      </div>
      {confirm && (
        <div className="v2-alert v2-alert-info" role="alertdialog" aria-labelledby="gcal-disc">
          <strong id="gcal-disc">{t("Disconnect Google Calendar?", "Google 캘린더 연결을 해제할까요?")}</strong> {t("Saved records stay.", "저장된 기록은 남아요.")}
          <div className="v2-settings-choices"><button type="button" className="v2-btn" autoFocus onClick={() => setConfirm(false)}>{t("Cancel", "취소")}</button><button type="button" className="v2-btn v2-btn-danger" onClick={() => { setConfirm(false); run(() => source.disconnect(), t("Disconnected.", "연결을 해제했어요.")); }}>{t("Disconnect", "연결 해제")}</button></div>
        </div>
      )}
      <span aria-live="polite" className="v2-meta" style={{ color: shownNote?.error ? "var(--v2-danger)" : undefined }}>{shownNote?.text}</span>
    </section>
  );
}
