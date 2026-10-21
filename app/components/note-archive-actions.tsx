"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Archive, LoaderCircle, Undo2 } from "lucide-react";
import { useHydrated } from "@/app/components/v2/use-hydrated";

export function useNoteArchive() {
  const router = useRouter();
  const lock = useRef(false);
  const ready = useHydrated();
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 5000);
    return () => clearTimeout(timer);
  }, [notice]);
  const [undo, setUndo] = useState<{ id: string; title: string } | null>(null);
  useEffect(() => {
    if (!undo) return;
    const timer = setTimeout(() => setUndo(null), 5000);
    return () => clearTimeout(timer);
  }, [undo]);

  async function change(id: string, title: string, archived: boolean) {
    if (lock.current) return;
    lock.current = true;
    setPendingId(id);
    setError("");
    try {
      const response = await fetch(`/api/life/journal/${encodeURIComponent(id)}`, {
        method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ archived }),
      });
      if (!response.ok) throw new Error("REQUEST_FAILED");
      setNotice(archived ? `Archived “${title}”.` : `Restored “${title}”.`);
      setUndo(archived ? { id, title } : null);
      router.refresh(); window.dispatchEvent(new Event("yongju-private-refresh"));
    } catch {
      setError(archived ? "Couldn’t archive. The note stays in the list; check the connection and try Archive again." : "Couldn’t restore. Check it in the Archive and try again.");
    } finally {
      lock.current = false;
      setPendingId(null);
    }
  }
  const feedback = <div aria-live="polite" aria-atomic="true">
    {error && <p role="alert" className="v2-alert v2-alert-danger" style={{ margin: "8px 0 0" }}>{error}</p>}
    {notice && <div role="status" className="v2-inline-notice">
      <span style={{ flex: 1, minWidth: 0, overflowWrap: "anywhere" }}>{notice}</span>
      {undo && <button type="button" disabled={pendingId !== null} onClick={() => void change(undo.id, undo.title, false)}><Undo2 size={16} aria-hidden="true" />Undo</button>}
      <Link href="/archive">View archive</Link>
    </div>}
  </div>;
  return { ready, archive: (id: string, title: string) => change(id, title, true), pendingId, feedback };
}

export function ArchiveNoteButton({ id, title, pendingId, archive, ready }: { id: string; title: string; ready: boolean; pendingId: string | null; archive: (id: string, title: string) => Promise<void> }) {
  return <button type="button" className="v2-btn v2-btn-ghost" disabled={!ready || pendingId !== null} onClick={() => void archive(id, title)} aria-label={`Archive note ${title}`}>
    {pendingId === id ? <LoaderCircle size={16} className="animate-spin" aria-hidden="true" /> : <Archive size={16} aria-hidden="true" />}<span>Archive</span>
  </button>;
}
