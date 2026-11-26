"use client";

import { FormEvent, useEffect, useId, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Save, LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";

import ConfirmDialog from "@/app/components/v2/confirm-dialog";
import { useT } from "@/app/components/v2/settings/preferences";
import {createLamJournalSource,newLamJournalClientId,LamJournalApiError} from "@/lib/integrations/lam-journal.mjs";
import type {LamEntry} from "@/app/projects/projects-screen";
export type EditableLamEntry=LamEntry & {version:string};

type SubmitState = { tone: "idle" | "success" | "error"; message: string };

export function LamJournalForm({ defaultDate, defaultDay, defaultTopic, projectId, entry, onReload, onSaved }: { defaultDate: string; defaultDay?: number | null; defaultTopic?: string | null; projectId?:string|null;entry?:EditableLamEntry;onReload?:()=>void;onSaved?:()=>void }) {
  const tr = useT();
  const formRef = useRef<HTMLFormElement>(null);
  const router = useRouter();
  const source=useMemo(()=>createLamJournalSource(),[]);
  const [clientId,setClientId]=useState(newLamJournalClientId);
  const [version,setVersion]=useState(entry?.version);
  const [conflict,setConflict]=useState(false),[reloadConfirm,setReloadConfirm]=useState(false);
  const initial=useRef<Record<string,FormDataEntryValue>>({});
  const prefix=useId(),fieldId=(key:string)=>prefix+'-'+key;
  useEffect(()=>{if(formRef.current)initial.current=Object.fromEntries(new FormData(formRef.current).entries());},[entry?.id]);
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
      const changes=Object.fromEntries(Object.entries(body).filter(([key,value])=>String(initial.current[key]??"")!==String(value)));
      if(entry&&!Object.keys(changes).length){setState({tone:"idle",message:"No changes to save."});return;}
      const result=entry?await source.update(entry.id,version,changes,projectId):await source.create({...body,clientId,projectId});
      if(!result.entry?.id)throw new Error("The saved record could not be re-read. Keep your input and try again.");
      setVersion(result.entry.version);setConflict(false);
      if(entry)initial.current=body;else {form.reset();setClientId(newLamJournalClientId());}
      setState({ tone: "success", message: entry?"Study record updated.":"Study session saved. It shows in the history right away." });
      router.refresh(); window.dispatchEvent(new Event("yongju-private-refresh"));
      onSaved?.(); // an editor opened for one record closes once it is saved (2026-11-25)
    } catch (error) {
      setConflict(error instanceof LamJournalApiError && error.code==="version_conflict");
      setState({
        tone: "error",
        message: error instanceof Error ? error.message : "Couldn’t save. Please try again.",
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <form data-lam-journal-form={entry?"edit":"new"} ref={formRef} onSubmit={handleSubmit} className="space-y-5">
      <fieldset disabled={saving} className="space-y-5" style={{border:0,padding:0,margin:0,minWidth:0}}>
      <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_140px]">
        <Field label="Study date" htmlFor={fieldId("studyDate")} required>
          <Input id={fieldId("studyDate")} name="studyDate" type="date" defaultValue={entry?.studyDate??defaultDate} required />
        </Field>
        <Field label="Lesson Day" htmlFor={fieldId("dayNumber")}>
          <Input id={fieldId("dayNumber")} name="dayNumber" type="number" min={1} max={999} placeholder="e.g. 12" defaultValue={entry?.dayNumber??defaultDay??undefined} />
        </Field>
      </div>

      <Field label="Topic" htmlFor={fieldId("topic")} required hint="Up to 120 characters">
        <Input id={fieldId("topic")} name="topic" maxLength={120} required placeholder="e.g. Why PECVD needs plasma" defaultValue={entry?.topic??defaultTopic??undefined} />
      </Field>

      <Field label="My answer" htmlFor={fieldId("answer")} required hint="Explain what you learned in your own words.">
        <Textarea id={fieldId("answer")} name="answer" defaultValue={entry?.answer??""} maxLength={5000} required placeholder="Answers, equipment flow, process principles — in your own words." className="min-h-40 resize-y leading-6" />
      </Field>

      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Quiz score" htmlFor={fieldId("quizScore")}>
          <NativeSelect id={fieldId("quizScore")} name="quizScore" defaultValue={entry?.quizScore??""} className="w-full">
            <NativeSelectOption value="">Not set</NativeSelectOption>
            {[0, 1, 2, 3, 4, 5, 6].map((score) => <NativeSelectOption key={score} value={score}>{score} / 6</NativeSelectOption>)}
          </NativeSelect>
        </Field>
        <Field label="Understanding" htmlFor={fieldId("understanding")}>
          <NativeSelect id={fieldId("understanding")} name="understanding" defaultValue={entry?.understanding??""} className="w-full">
            <NativeSelectOption value="">Not set</NativeSelectOption>
            {[1, 2, 3, 4, 5].map((level) => <NativeSelectOption key={level} value={level}>{level} / 5</NativeSelectOption>)}
          </NativeSelect>
        </Field>
        <Field label="Time studied" htmlFor={fieldId("studyMinutes")} hint="Minutes">
          <Input id={fieldId("studyMinutes")} name="studyMinutes" defaultValue={entry?.studyMinutes??""} type="number" min={1} max={600} placeholder="e.g. 30" />
        </Field>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Field label="Key mistakes & corrections" htmlFor={fieldId("keyMistake")} hint="Up to 2,000 characters">
          <Textarea id={fieldId("keyMistake")} name="keyMistake" defaultValue={entry?.keyMistake??""} maxLength={2000} placeholder="What you got wrong, why, and the right concept." className="min-h-28 resize-y leading-6" />
        </Field>
        <Field label="Hardest part" htmlFor={fieldId("hardestPart")} hint="Up to 1,000 characters">
          <Textarea id={fieldId("hardestPart")} name="hardestPart" defaultValue={entry?.hardestPart??""} maxLength={1000} placeholder="Where you got stuck, or a question to check next time." className="min-h-28 resize-y leading-6" />
        </Field>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Revisit on" htmlFor={fieldId("reviewDate")}>
          <Input id={fieldId("reviewDate")} name="reviewDate" defaultValue={entry?.reviewDate??""} type="date" />
        </Field>
        <Field label="Next depth" htmlFor={fieldId("nextDepth")}>
          <NativeSelect id={fieldId("nextDepth")} name="nextDepth" defaultValue={entry?.nextDepth??""} className="w-full">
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
          {saving ? "Saving" : entry?"Save changes":"Save session"}
        </Button>
      </div>
      {conflict&&onReload&&<button type="button" className="v2-btn" onClick={()=>setReloadConfirm(true)}>Reload saved record</button>}
      </fieldset>
      <ConfirmDialog open={reloadConfirm} title={tr("Reload this record?", "기록을 다시 불러올까요?")} confirmLabel={tr("Reload", "다시 불러오기")} cancelLabel={tr("Keep editing", "계속 편집")} onCancel={()=>setReloadConfirm(false)} onConfirm={()=>{setReloadConfirm(false);onReload?.();}}>
        {tr("Unsaved edits are replaced with the latest saved record.", "저장하지 않은 수정 내용이 최근 저장본으로 바뀌어요.")}
      </ConfirmDialog>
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
