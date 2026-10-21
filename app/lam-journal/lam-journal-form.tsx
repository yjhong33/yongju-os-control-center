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

export function LamJournalForm({ defaultDate, defaultDay, defaultTopic }: { defaultDate: string; defaultDay?: number | null; defaultTopic?: string | null }) {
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
      const payload = await response.json().catch(() => ({})) as { error?: string };
      if (!response.ok) {
        throw new Error(payload.error || "Couldn’t save. Please try again.");
      }

      form.reset();
      setState({ tone: "success", message: "Study session saved. It shows in the history right away." });
      router.refresh(); window.dispatchEvent(new Event("yongju-private-refresh"));
    } catch (error) {
      setState({
        tone: "error",
        message: error instanceof Error ? error.message : "Couldn’t save. Please try again.",
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <form ref={formRef} onSubmit={handleSubmit} className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_140px]">
        <Field label="Study date" htmlFor="studyDate" required>
          <Input id="studyDate" name="studyDate" type="date" defaultValue={defaultDate} required />
        </Field>
        <Field label="Lesson Day" htmlFor="dayNumber">
          <Input id="dayNumber" name="dayNumber" type="number" min={1} max={999} placeholder="e.g. 12" defaultValue={defaultDay ?? undefined} />
        </Field>
      </div>

      <Field label="Topic" htmlFor="topic" required hint="Up to 120 characters">
        <Input id="topic" name="topic" maxLength={120} required placeholder="e.g. Why PECVD needs plasma" defaultValue={defaultTopic ?? undefined} />
      </Field>

      <Field label="My answer" htmlFor="answer" required hint="Explain what you learned in your own words.">
        <Textarea id="answer" name="answer" maxLength={5000} required placeholder="Answers, equipment flow, process principles — in your own words." className="min-h-40 resize-y leading-6" />
      </Field>

      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Quiz score" htmlFor="quizScore">
          <NativeSelect id="quizScore" name="quizScore" className="w-full">
            <NativeSelectOption value="">Not set</NativeSelectOption>
            {[0, 1, 2, 3, 4, 5, 6].map((score) => <NativeSelectOption key={score} value={score}>{score} / 6</NativeSelectOption>)}
          </NativeSelect>
        </Field>
        <Field label="Understanding" htmlFor="understanding">
          <NativeSelect id="understanding" name="understanding" className="w-full">
            <NativeSelectOption value="">Not set</NativeSelectOption>
            {[1, 2, 3, 4, 5].map((level) => <NativeSelectOption key={level} value={level}>{level} / 5</NativeSelectOption>)}
          </NativeSelect>
        </Field>
        <Field label="Time studied" htmlFor="studyMinutes" hint="Minutes">
          <Input id="studyMinutes" name="studyMinutes" type="number" min={1} max={600} placeholder="e.g. 30" />
        </Field>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Field label="Key mistakes & corrections" htmlFor="keyMistake" hint="Up to 2,000 characters">
          <Textarea id="keyMistake" name="keyMistake" maxLength={2000} placeholder="What you got wrong, why, and the right concept." className="min-h-28 resize-y leading-6" />
        </Field>
        <Field label="Hardest part" htmlFor="hardestPart" hint="Up to 1,000 characters">
          <Textarea id="hardestPart" name="hardestPart" maxLength={1000} placeholder="Where you got stuck, or a question to check next time." className="min-h-28 resize-y leading-6" />
        </Field>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Revisit on" htmlFor="reviewDate">
          <Input id="reviewDate" name="reviewDate" type="date" />
        </Field>
        <Field label="Next depth" htmlFor="nextDepth">
          <NativeSelect id="nextDepth" name="nextDepth" className="w-full">
            <NativeSelectOption value="">Not set</NativeSelectOption>
            <NativeSelectOption value="lighter">A bit lighter</NativeSelectOption>
            <NativeSelectOption value="same">Same depth</NativeSelectOption>
            <NativeSelectOption value="deeper">Deeper</NativeSelectOption>
          </NativeSelect>
        </Field>
      </div>

      <div className="flex flex-col gap-3 border-t border-[var(--v2-line-soft)] pt-5 sm:flex-row sm:items-center sm:justify-between">
        <p className={`v2-status ${state.tone === "success" ? "v2-status-ok" : state.tone === "error" ? "v2-status-error" : ""}`} role="status" aria-live="polite">
          {state.message || "Saved to your account only; never sent anywhere else."}
        </p>
        <Button type="submit" disabled={saving} className="min-h-11 px-5">
          {saving ? <LoaderCircle className="animate-spin" /> : <Save />}
          {saving ? "Saving" : "Save session"}
        </Button>
      </div>
    </form>
  );
}

function Field({ label, htmlFor, hint, required, children }: { label: string; htmlFor: string; hint?: string; required?: boolean; children: React.ReactNode }) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-3">
        <Label htmlFor={htmlFor} className="text-[var(--v2-text-2)]">{label}{required && <span className="text-[var(--v2-primary)]" aria-hidden="true">*</span>}</Label>
        {hint && <span className="text-xs text-[var(--v2-text-3)]">{hint}</span>}
      </div>
      {children}
    </div>
  );
}
