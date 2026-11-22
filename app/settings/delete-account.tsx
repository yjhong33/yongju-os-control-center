"use client";

import { FormEvent, useState } from "react";
import { LoaderCircle, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";

const CONFIRMATION = "삭제";

export default function DeleteAccount() {
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (typed.trim() !== CONFIRMATION) return;
    setPending(true);
    setError("");
    try {
      const response = await fetch("/api/account", { method: "DELETE", headers: { "content-type": "application/json" }, body: JSON.stringify({ confirmation: CONFIRMATION }) });
      const result = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setError(result.error ?? "계정을 삭제하지 못했습니다.");
        return;
      }
      window.location.replace("/login?deleted=1");
    } catch {
      setError("연결을 확인하고 다시 시도해 주세요. 기록은 그대로 있습니다.");
    } finally {
      setPending(false);
    }
  }

  if (!open) {
    return (
      <Button type="button" variant="outline" onClick={() => setOpen(true)} className="min-h-11 border-rose-300/25 bg-transparent text-rose-200 hover:bg-rose-400/10 hover:text-rose-100">
        <Trash2 className="mr-2 h-4 w-4" />계정 삭제
      </Button>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4 rounded-2xl border border-rose-300/20 bg-rose-400/[.05] p-4">
      <div>
        <p className="font-medium text-rose-100">정말 삭제할까요?</p>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm leading-6 text-rose-100/80">
          <li>목표, 프로젝트, 메모, 학습일지, 설정이 모두 지워집니다.</li>
          <li>지운 기록은 되돌릴 수 없습니다.</li>
          <li>같은 Google 계정으로 다시 로그인하면 빈 상태로 새로 시작합니다.</li>
        </ul>
      </div>
      <div className="space-y-2">
        <label htmlFor="delete-confirm" className="block text-sm text-rose-100">확인을 위해 <b>{CONFIRMATION}</b>를 입력하세요</label>
        <input id="delete-confirm" value={typed} onChange={(event) => setTyped(event.target.value)} autoComplete="off" className="min-h-11 w-full rounded-xl border border-rose-300/25 bg-[#07101f] px-3 text-base text-slate-100 focus:border-rose-300/60 focus:outline-none" />
      </div>
      {error && <p role="alert" className="text-sm text-rose-200">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={pending || typed.trim() !== CONFIRMATION} className="min-h-11 bg-rose-400 text-[#07101f] hover:bg-rose-300 disabled:opacity-40">
          {pending ? <LoaderCircle className="mr-2 h-4 w-4 animate-spin" /> : <Trash2 className="mr-2 h-4 w-4" />}모든 기록과 계정 삭제
        </Button>
        <Button type="button" variant="ghost" onClick={() => { setOpen(false); setTyped(""); setError(""); }} className="min-h-11 text-slate-300">취소</Button>
      </div>
    </form>
  );
}
