"use client";

import { useEffect, useRef } from "react";
import { NotebookPen, X } from "lucide-react";
import NotesPanel from "./components/notes-panel";
import { useHydrated } from "./components/v2/use-hydrated";

type Note = { id: string; title: string; body: string; occurredAt: string };

/** Memo capture (existing feature, kept on v2 home). Opens a native dialog; `/#capture` opens it directly. */
export default function HomeCapture({ notes, today, available }: { notes: Note[]; today: string; available: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const ready = useHydrated();
  useEffect(() => {
    const openFromHash = () => { if (window.location.hash === "#capture" && !dialog.current?.open) dialog.current?.showModal(); };
    openFromHash();
    window.addEventListener("hashchange", openFromHash);
    return () => window.removeEventListener("hashchange", openFromHash);
  }, []);
  const open = () => dialog.current?.showModal();
  const close = () => {
    dialog.current?.close();
    if (window.location.hash === "#capture") window.history.replaceState(null, "", window.location.pathname + window.location.search);
  };
  return <>
    <button type="button" disabled={!ready} className="v2-btn v2-btn-soft v2-capture-btn" aria-label="메모 남기기" onClick={open}><NotebookPen size={16} aria-hidden="true" />메모</button>
    <dialog ref={dialog} className="v2-capture" aria-labelledby="capture-title" onCancel={close}>
      <div className="v2-capture-head"><h2 id="capture-title" className="v2-h2">자유롭게 기록 남기기</h2><button type="button" className="v2-icon-btn" aria-label="메모 창 닫기" onClick={close}><X size={20} aria-hidden="true" /></button></div>
      <p className="v2-meta" style={{ margin: 0 }}>오늘의 메모를 남기고, 기존 메모를 수정·보관할 수 있습니다. 보관한 메모는 보관함에서 복원합니다.</p>
      {available ? <NotesPanel notes={notes} today={today} /> : <p role="alert" className="v2-alert v2-alert-danger" style={{ margin: 0 }}>기록 저장소를 불러오지 못했습니다. 기존 기록은 보존됩니다. 새로고침해 다시 시도해 주세요.</p>}
      <a href="/life?tab=footsteps" style={{ display: "inline-flex", alignItems: "center", minHeight: 44, fontSize: 14 }}>전체 발자취 보기</a>
    </dialog>
  </>;
}
