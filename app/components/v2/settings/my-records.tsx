"use client";
import { useRef, useState } from "react";
import { CloudCheck, DownloadSimple, UploadSimple } from "@phosphor-icons/react/ssr";
import { Group, NavRow } from "./settings-list";
import { useT } from "./preferences";
import { notify } from "../notice";

/**
 * Settings › 내 기록 (2026-11-24, user request): first says that records live with the Google account, so nothing has
 * to be saved by hand; then export (a JSON copy) and import (adds back only what is missing; nothing is overwritten).
 */
type Preview = { file: File; archive: unknown; exportedAt: string | null; rows: number };
type Result = { added: number; kept: number; skipped: number };

export default function MyRecords() {
  const t = useT();
  const input = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Result | null>(null);

  const ERRORS: Record<string, string> = {
    invalid_file: t("This isn’t a records file exported from this app.", "이 앱에서 내보낸 기록 파일이 아니에요."),
    different_account: t("This backup belongs to a different Google account. Sign in with that account to restore it.", "다른 구글 계정의 백업이에요. 그 계정으로 로그인해서 불러와 주세요."),
    too_many_records: t("The file has too many records to restore at once.", "기록이 너무 많아 한 번에 불러올 수 없어요."),
    file_too_large: t("The file is too large (8 MB at most).", "파일이 너무 커요 (최대 8MB)."),
  };

  // Export without leaving the app (2026-11-24): an installed iPhone app opened the JSON as a page with no way back.
  // The file goes to the phone's share sheet (Save to Files, AirDrop …) or, where that is not available, downloads.
  const [exporting, setExporting] = useState(false);
  const exportRecords = async () => {
    if (exporting) return;
    setExporting(true); setError(null);
    try {
      const response = await fetch("/api/account/export", { credentials: "same-origin", cache: "no-store" });
      if (!response.ok) throw new Error(String(response.status));
      const name = /filename="([^"]+)"/.exec(response.headers.get("content-disposition") ?? "")?.[1] ?? "records.json";
      const file = new File([await response.blob()], name, { type: "application/json" });
      if (navigator.canShare?.({ files: [file] })) {
        try { await navigator.share({ files: [file], title: name }); notify(t("Records exported", "기록을 내보냈어요")); }
        catch (e) { if ((e as Error)?.name !== "AbortError") throw e; } // closing the share sheet is not an error
        return;
      }
      const url = URL.createObjectURL(file);
      const link = Object.assign(document.createElement("a"), { href: url, download: name });
      document.body.appendChild(link); link.click(); link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
      notify(t("Records exported", "기록을 내보냈어요"));
    } catch {
      setError(t("Couldn’t export the records. Try again.", "내보내지 못했어요. 다시 시도해 주세요."));
    } finally { setExporting(false); }
  };

  const choose = async (file: File | undefined) => {
    setError(null); setResult(null); setPreview(null);
    if (!file) return;
    if (file.size > 8 * 1024 * 1024) { setError(ERRORS.file_too_large); return; }
    try {
      const archive = JSON.parse(await file.text()) as { format?: unknown; exportedAt?: unknown; records?: Record<string, unknown> };
      if (typeof archive.format !== "string" || !archive.format.startsWith("yongju-os-personal-records/") || !archive.records) throw new Error();
      const rows = Object.values(archive.records).reduce<number>((n, v) => n + (Array.isArray(v) ? v.length : 0), 0);
      setPreview({ file, archive, exportedAt: typeof archive.exportedAt === "string" ? archive.exportedAt : null, rows });
    } catch { setError(ERRORS.invalid_file); }
    finally { if (input.current) input.current.value = ""; }
  };

  const restore = async () => {
    if (!preview || busy) return;
    setBusy(true); setError(null);
    try {
      const response = await fetch("/api/account/import", { method: "POST", credentials: "same-origin", cache: "no-store", headers: { "content-type": "application/json" }, body: JSON.stringify(preview.archive) });
      const data = await response.json().catch(() => null) as ({ ok?: boolean; code?: string } & Partial<Result>) | null;
      if (!response.ok || !data?.ok) { setError(ERRORS[data?.code ?? ""] ?? t("Couldn’t restore the records. Try again.", "불러오지 못했어요. 다시 시도해 주세요.")); return; }
      setResult({ added: data.added ?? 0, kept: data.kept ?? 0, skipped: data.skipped ?? 0 });
      setPreview(null);
      notify(t("Records restored", "기록을 불러왔어요"));
      window.dispatchEvent(new Event("yongju-private-refresh"));
    } catch { setError(t("Couldn’t restore the records. Try again.", "불러오지 못했어요. 다시 시도해 주세요.")); }
    finally { setBusy(false); }
  };

  const when = (iso: string | null) => iso ? new Intl.DateTimeFormat(t("en-US", "ko-KR"), { timeZone: "Asia/Seoul", year: "numeric", month: "long", day: "numeric", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(iso)) : t("unknown date", "날짜 모름");

  return <div className="v2-st-stack">
    <section className="v2-st-group v2-records-note" aria-labelledby="records-safe-h">
      <div className="v2-records-card">
        <span className="v2-st-tile" data-tone="mint" aria-hidden="true"><CloudCheck size={17} weight="duotone" /></span>
        <div>
          <h2 id="records-safe-h">{t("Your records are kept with your Google account", "기록은 구글 계정에 저장돼요")}</h2>
          <p>{t("Everything you write — to-dos, habit checks, reflections — is saved automatically to the account you signed in with. On a new phone, or after deleting and reinstalling the app, sign in with the same Google account and it is all there.",
            "할 일, 습관 체크, 회고처럼 앱에 적은 내용은 로그인한 구글 계정에 자동으로 저장돼요. 휴대폰을 바꾸거나 앱을 지웠다가 다시 설치해도, 같은 구글 계정으로 로그인하면 그대로 돌아와요.")}</p>
          <p className="v2-records-sub">{t("You don’t need to save anything yourself. Export only when you want your own copy.", "따로 저장하지 않아도 괜찮아요. 내보내기는 내 기기에 사본을 따로 두고 싶을 때만 쓰세요.")}</p>
        </div>
      </div>
    </section>

    <Group title={t("Backup", "백업")} id="records-backup-h">
      <NavRow icon={DownloadSimple} tone="grey" label={exporting ? t("Preparing…", "준비 중…") : t("Export my records", "내 기록 내보내기")} value="JSON" onClick={() => void exportRecords()} />
      <NavRow icon={UploadSimple} tone="grey" label={t("Restore from a file", "파일에서 불러오기")} onClick={() => input.current?.click()} />
    </Group>
    <input ref={input} type="file" accept="application/json,.json" hidden onChange={event => void choose(event.target.files?.[0])} />

    {preview && <section className="v2-panel v2-records-confirm" aria-labelledby="records-confirm-h">
      <h3 id="records-confirm-h" className="v2-h2">{t("Restore this backup?", "이 백업을 불러올까요?")}</h3>
      <p className="v2-meta">{preview.file.name} · {when(preview.exportedAt)} · {t(`${preview.rows} records`, `기록 ${preview.rows}개`)}</p>
      <p className="v2-body">{t("Only records that are missing now are added. Nothing you have is changed or deleted.", "지금 없는 기록만 추가해요. 지금 있는 기록은 바꾸거나 지우지 않아요.")}</p>
      <div className="v2-form-actions">
        <button type="button" className="v2-btn" disabled={busy} onClick={() => setPreview(null)}>{t("Cancel", "취소")}</button>
        <button type="button" className="v2-btn v2-btn-primary" disabled={busy} aria-busy={busy || undefined} onClick={() => void restore()}>{busy ? t("Restoring…", "불러오는 중…") : t("Restore", "불러오기")}</button>
      </div>
    </section>}
    {result && <p className="v2-st-note" role="status">{t(`Added ${result.added}. Already there: ${result.kept}.`, `${result.added}개를 불러왔어요. 이미 있던 ${result.kept}개는 그대로 두었어요.`)}{result.skipped ? t(` ${result.skipped} couldn’t be restored.`, ` ${result.skipped}개는 불러오지 못했어요.`) : ""}</p>}
    {error && <p className="v2-st-note v2-danger-text" role="alert">{error}</p>}
  </div>;
}
