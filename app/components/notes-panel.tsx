"use client";

import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { CalendarDays, LoaderCircle, Pencil, Plus, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";

type Note = { id: string; occurredAt: string; title: string; body: string };

export default function NotesPanel({ notes, today }: { notes: Note[]; today: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setMessage("");
    const form = event.currentTarget;
    const values = Object.fromEntries(new FormData(form).entries());
    try {
      const response = await fetch("/api/life", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...values, type: "journal" }) });
      const result = await response.json() as { error?: string };
      if (!response.ok) { setMessage(result.error ?? "저장하지 못했습니다."); return; }
      form.reset();
      router.refresh();
    } catch {
      setMessage("연결을 확인하고 다시 시도해 주세요.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div>
      <form onSubmit={create} className="space-y-2.5">
        <input name="title" required maxLength={160} placeholder="오늘 남길 제목" className="min-h-11 w-full rounded-xl border border-white/10 bg-[#07101f] px-3 text-base text-slate-100 placeholder:text-slate-600 focus:border-amber-300/50 focus:outline-none" />
        <textarea name="body" required maxLength={5000} rows={2} placeholder="무엇을 했나요? 자유롭게 남겨 보세요." className="w-full resize-y rounded-xl border border-white/10 bg-[#07101f] px-3 py-2 text-base leading-6 text-slate-100 placeholder:text-slate-600 focus:border-amber-300/50 focus:outline-none" />
        <input type="hidden" name="occurredAt" value={today} />
        <div className="flex items-center gap-3">
          <Button type="submit" disabled={pending} className="motion-sheen min-h-11 bg-amber-300 text-[#07101f] hover:bg-amber-200">{pending ? <LoaderCircle className="mr-2 h-4 w-4 animate-spin" /> : <Plus className="mr-2 h-4 w-4" />}오늘 날짜로 남기기</Button>
          {message && <p role="status" aria-live="polite" className="text-sm text-slate-300">{message}</p>}
        </div>
      </form>

      <div className="mt-5 space-y-2">
        {notes.length === 0 && <p className="rounded-xl border border-dashed border-white/10 p-4 text-sm text-slate-500">아직 남긴 메모가 없습니다.</p>}
        {notes.map((note) => <NoteRow key={note.id} note={note} />)}
      </div>
    </div>
  );
}

function NoteRow({ note }: { note: Note }) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [pending, setPending] = useState<"save" | "delete" | null>(null);
  const [message, setMessage] = useState("");

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending("save");
    setMessage("");
    const values = Object.fromEntries(new FormData(event.currentTarget).entries());
    try {
      const response = await fetch(`/api/life/journal/${encodeURIComponent(note.id)}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify(values) });
      const result = await response.json() as { error?: string };
      if (!response.ok) { setMessage(result.error ?? "수정하지 못했습니다."); return; }
      setEditing(false);
      router.refresh();
    } catch {
      setMessage("연결을 확인하고 다시 시도해 주세요.");
    } finally {
      setPending(null);
    }
  }

  async function remove() {
    if (!window.confirm("이 메모를 삭제할까요?")) return;
    setPending("delete");
    try {
      const response = await fetch(`/api/life/journal/${encodeURIComponent(note.id)}`, { method: "DELETE" });
      if (!response.ok) { const result = await response.json() as { error?: string }; setMessage(result.error ?? "삭제하지 못했습니다."); return; }
      router.refresh();
    } catch {
      setMessage("연결을 확인하고 다시 시도해 주세요.");
    } finally {
      setPending(null);
    }
  }

  if (editing) {
    return (
      <form onSubmit={save} className="motion-page rounded-xl border border-amber-300/20 bg-amber-300/[.04] p-3">
        <input name="occurredAt" type="date" defaultValue={note.occurredAt} required className="mb-2 min-h-10 rounded-lg border border-white/10 bg-[#07101f] px-2.5 text-sm text-slate-100" />
        <input name="title" defaultValue={note.title} required maxLength={160} className="mb-2 min-h-10 w-full rounded-lg border border-white/10 bg-[#07101f] px-2.5 text-sm text-slate-100" />
        <textarea name="body" defaultValue={note.body} required maxLength={5000} rows={2} className="w-full resize-y rounded-lg border border-white/10 bg-[#07101f] px-2.5 py-1.5 text-sm leading-6 text-slate-100" />
        <div className="mt-2 flex items-center gap-2">
          <Button type="submit" size="sm" disabled={pending !== null} className="bg-amber-300 text-[#07101f] hover:bg-amber-200">{pending === "save" ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : "저장"}</Button>
          <Button type="button" size="sm" variant="ghost" onClick={() => setEditing(false)} disabled={pending !== null}><X className="h-3.5 w-3.5" /></Button>
          {message && <p role="status" className="text-xs text-rose-300">{message}</p>}
        </div>
      </form>
    );
  }

  return (
    <div className="motion-reveal group flex items-start gap-3 rounded-xl border border-white/6 bg-white/[.025] p-3 transition-colors hover:border-amber-300/20">
      <div className="min-w-0 flex-1">
        <time className="inline-flex items-center gap-1.5 text-xs text-amber-200"><CalendarDays className="h-3 w-3" />{note.occurredAt}</time>
        <p className="mt-1 font-medium text-slate-200">{note.title}</p>
        <p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-slate-400">{note.body}</p>
        {message && <p role="status" className="mt-1 text-xs text-rose-300">{message}</p>}
      </div>
      <div className="flex shrink-0 gap-1">
        <Button type="button" variant="ghost" size="icon" onClick={() => setEditing(true)} disabled={pending !== null} aria-label="메모 수정" className="h-8 w-8 text-slate-500 hover:text-amber-200"><Pencil className="h-3.5 w-3.5" /></Button>
        <Button type="button" variant="ghost" size="icon" onClick={() => void remove()} disabled={pending !== null} aria-label="메모 삭제" className="h-8 w-8 text-slate-500 hover:text-rose-300">{pending === "delete" ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}</Button>
      </div>
    </div>
  );
}
