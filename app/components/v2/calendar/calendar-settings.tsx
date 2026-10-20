"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { StatusBadge, type BadgeTone } from "../ui";
import { CALENDAR_STATE, CalendarApiError, addDays, createCalendarHttpSource, describeCalendarError } from "@/lib/integrations/calendar.mjs";

type Status = { readOnly?: boolean; canCreate?: boolean; manualCreateEnabled?: boolean; needsReauthorization?: boolean; state: keyof typeof CALENDAR_STATE; configured: boolean; canWrite: boolean; lastSuccessAt: string | null; failure: string | null; source: string };

/** 설정 › Google Calendar: 상태, OAuth 연결 진입(사용자 동의), 수동 동기화, 연결 해제(확인). Foreground sync every five minutes. */
export default function CalendarSettings({ todayIso }: { todayIso: string }) {
  const source = useMemo(() => createCalendarHttpSource(), []);
  const [status, setStatus] = useState<Status | null>(null);
  const [note, setNote] = useState<{ text: string; error?: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let alive = true;
    source.status().then((s: Status) => { if (alive) setStatus(s); }, () => { if (alive) setNote({ text: "Calendar 상태를 불러오지 못했습니다.", error: true }); });
    return () => { alive = false; };
  }, [source, attempt]);

  useEffect(() => {
    const refresh = () => setAttempt(n => n + 1);
    window.addEventListener('yongju-calendar-refresh', refresh);
    return () => window.removeEventListener('yongju-calendar-refresh', refresh);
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
        {status && <StatusBadge tone={(status.configured ? state!.tone : "neutral") as BadgeTone}>{status.configured ? state!.label : "서버 설정 없음"}</StatusBadge>}
        {status?.readOnly && <StatusBadge tone="unverified">읽기 전용 · 일정 저장 불가</StatusBadge>}
      </div>
{status && !status.configured && <p className="v2-meta" style={{ margin: 0 }}>서버에 Google Calendar 연결 설정이 아직 없어 연결할 수 없습니다.</p>}
      {connected && <p className="v2-meta" style={{ margin: 0 }}>마지막 동기화 {status?.lastSuccessAt ? new Date(status.lastSuccessAt).toLocaleString("ko-KR", { timeZone: "Asia/Seoul" }) : "없음"}{status?.source === "local_fixture" ? " · 모의 기록(실제 Google 아님)" : ""}</p>}
      {status?.needsReauthorization && <p className="v2-alert v2-alert-info" role="status">일정을 추가하려면 같은 Google 계정으로 다시 연결해 주세요. 계정 확인용 이메일과 본인 기본 캘린더 권한을 확인합니다.</p>}
      {status?.failure && <p className="v2-alert v2-alert-danger" role="alert" style={{ margin: 0 }}>{describeCalendarError(status.failure)}</p>}
      <details className="v2-details">
        <summary>권한과 자동 동기화</summary>
        <p className="v2-meta" style={{ margin: 0 }}>{status?.readOnly ? "읽기 전용 연결입니다. 기본 캘린더 조회만 허용하며 일정 생성·수정·삭제·초대·알림은 하지 않습니다." : "연결하면 내가 소유한 기본 캘린더 일정만 조회하고, 직접 [저장]할 때만 새 일정을 만듭니다. 기존 일정 수정·삭제·참석자 초대·알림 메일은 하지 않습니다."}</p>
        <p className="v2-meta">로그인 후 화면을 보는 동안 5분마다 변경사항을 확인합니다. 다른 앱이나 탭으로 이동하면 자동 동기화를 멈춥니다.</p>
      </details>
      <div className="v2-form-actions">
        <Link href="/calendar" className="v2-btn">캘린더 열기</Link>
        {status?.configured && (!connected || status.needsReauthorization) && <a href={source.connectUrl} className="v2-btn v2-btn-primary">{status?.needsReauthorization ? "Google Calendar 다시 연결" : "Google로 연결"}</a>}
        {!status?.configured && <button type="button" className="v2-btn" disabled>Google로 연결</button>}
        {connected && <button type="button" className="v2-btn" disabled={busy} onClick={() => run(() => source.sync(addDays(todayIso, -7), addDays(todayIso, 60)), "기본 캘린더를 다시 읽었습니다.")}>{busy ? "동기화 중…" : "지금 동기화"}</button>}
        {connected && !confirm && <button type="button" className="v2-btn v2-btn-danger-text" disabled={busy} onClick={() => setConfirm(true)}>연결 해제…</button>}
      </div>
      {confirm && (
        <div className="v2-alert v2-alert-info" role="alertdialog" aria-labelledby="gcal-disc">
          <strong id="gcal-disc">Google Calendar 연결을 해제할까요?</strong> 저장된 일정 캐시와 기록은 보존하고 Google 권한 해제를 요청합니다. 실패하면 Google 계정 보안 설정에서 직접 제거해 주세요.
          <div className="v2-settings-choices"><button type="button" className="v2-btn" autoFocus onClick={() => setConfirm(false)}>취소</button><button type="button" className="v2-btn v2-btn-danger" onClick={() => { setConfirm(false); run(() => source.disconnect(), "연결을 해제했습니다. 기록은 보존했습니다."); }}>연결 해제</button></div>
        </div>
      )}
      <span aria-live="polite" className="v2-meta" style={{ color: note?.error ? "var(--v2-danger)" : undefined }}>{note?.text}</span>
    </section>
  );
}
