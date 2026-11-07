"use client";

import { FormEvent, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Save, LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";

type SubmitState = { tone: "idle" | "success" | "error"; message: string };

export function LamJournalForm({ defaultDate }: { defaultDate: string }) {
  const formRef = useRef<HTMLFormElement>(null);
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [state, setState] = useState<SubmitState>({ tone: "idle", message: "" });

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;

    setSaving(true);
    setState({ tone: "idle", message: "" });
    const form = event.currentTarget;
    const body = Object.fromEntries(new FormData(form).entries());

    try {
      const response = await fetch("/api/lam-journal", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error((typeof payload === "object" && payload !== null && "error" in payload && typeof payload.error === "string" ? payload.error : undefined) || "저장하지 못했습니다. 다시 시도해 주세요.");
      }

      form.reset();
      setState({ tone: "success", message: "학습일지를 저장했습니다. 히스토리에 바로 반영됩니다." });
      router.refresh();
    } catch (error) {
      setState({
        tone: "error",
        message: error instanceof Error ? error.message : "저장하지 못했습니다. 다시 시도해 주세요.",
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <form ref={formRef} onSubmit={handleSubmit} className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_140px]">
        <Field label="학습 날짜" htmlFor="studyDate" required>
          <Input id="studyDate" name="studyDate" type="date" defaultValue={defaultDate} required className="border-white/10 bg-black/10" />
        </Field>
        <Field label="학습 Day" htmlFor="dayNumber">
          <Input id="dayNumber" name="dayNumber" type="number" min={1} max={999} placeholder="예: 12" className="border-white/10 bg-black/10" />
        </Field>
      </div>

      <Field label="오늘의 주제" htmlFor="topic" required hint="120자 이내">
        <Input id="topic" name="topic" maxLength={120} required placeholder="예: PECVD에서 플라즈마가 필요한 이유" className="border-white/10 bg-black/10" />
      </Field>

      <Field label="내 답변" htmlFor="answer" required hint="배운 내용을 내 말로 설명해 보세요.">
        <Textarea id="answer" name="answer" maxLength={5000} required placeholder="질문에 대한 답, 장비 흐름, 공정 원리를 자유롭게 기록합니다." className="min-h-40 resize-y border-white/10 bg-black/10 leading-6" />
      </Field>

      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="퀴즈 점수" htmlFor="quizScore">
          <NativeSelect id="quizScore" name="quizScore" className="w-full border-white/10 bg-[#0b1729]">
            <NativeSelectOption value="">선택 안 함</NativeSelectOption>
            {[0, 1, 2, 3, 4, 5, 6].map((score) => <NativeSelectOption key={score} value={score}>{score} / 6</NativeSelectOption>)}
          </NativeSelect>
        </Field>
        <Field label="이해도" htmlFor="understanding">
          <NativeSelect id="understanding" name="understanding" className="w-full border-white/10 bg-[#0b1729]">
            <NativeSelectOption value="">선택 안 함</NativeSelectOption>
            {[1, 2, 3, 4, 5].map((level) => <NativeSelectOption key={level} value={level}>{level} / 5</NativeSelectOption>)}
          </NativeSelect>
        </Field>
        <Field label="실제 학습 시간" htmlFor="studyMinutes" hint="분">
          <Input id="studyMinutes" name="studyMinutes" type="number" min={1} max={600} placeholder="예: 30" className="border-white/10 bg-black/10" />
        </Field>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Field label="핵심 오답·교정" htmlFor="keyMistake" hint="2,000자 이내">
          <Textarea id="keyMistake" name="keyMistake" maxLength={2000} placeholder="틀린 답과 왜 틀렸는지, 올바른 개념을 함께 적습니다." className="min-h-28 resize-y border-white/10 bg-black/10 leading-6" />
        </Field>
        <Field label="가장 어려웠던 점" htmlFor="hardestPart" hint="1,000자 이내">
          <Textarea id="hardestPart" name="hardestPart" maxLength={1000} placeholder="막힌 개념이나 다음에 다시 확인할 질문을 적습니다." className="min-h-28 resize-y border-white/10 bg-black/10 leading-6" />
        </Field>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="복습 예정일" htmlFor="reviewDate">
          <Input id="reviewDate" name="reviewDate" type="date" className="border-white/10 bg-black/10" />
        </Field>
        <Field label="다음 학습 깊이" htmlFor="nextDepth">
          <NativeSelect id="nextDepth" name="nextDepth" className="w-full border-white/10 bg-[#0b1729]">
            <NativeSelectOption value="">선택 안 함</NativeSelectOption>
            <NativeSelectOption value="lighter">조금 더 쉽게</NativeSelectOption>
            <NativeSelectOption value="same">같은 깊이로</NativeSelectOption>
            <NativeSelectOption value="deeper">더 깊게</NativeSelectOption>
          </NativeSelect>
        </Field>
      </div>

      <div className="flex flex-col gap-3 border-t border-white/8 pt-5 sm:flex-row sm:items-center sm:justify-between">
        <p className={`min-h-5 text-sm ${state.tone === "success" ? "text-emerald-300" : state.tone === "error" ? "text-rose-300" : "text-slate-500"}`} role="status" aria-live="polite">
          {state.message || "기록은 owner-only D1에 저장되며 외부로 발송되지 않습니다."}
        </p>
        <Button type="submit" disabled={saving} className="min-h-11 bg-cyan-400 px-5 text-[#07101f] hover:bg-cyan-300">
          {saving ? <LoaderCircle className="animate-spin" /> : <Save />}
          {saving ? "저장 중" : "오늘 기록 저장"}
        </Button>
      </div>
    </form>
  );
}

function Field({ label, htmlFor, hint, required, children }: { label: string; htmlFor: string; hint?: string; required?: boolean; children: React.ReactNode }) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-3">
        <Label htmlFor={htmlFor} className="text-slate-300">{label}{required && <span className="text-cyan-300" aria-hidden="true">*</span>}</Label>
        {hint && <span className="text-xs text-slate-600">{hint}</span>}
      </div>
      {children}
    </div>
  );
}
