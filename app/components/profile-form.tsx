"use client";

import { useRouter } from "next/navigation";
import { FormEvent, useState, useSyncExternalStore } from "react";
import { Check, LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import TimeZoneSelect from "./time-zone-select";

type Props = {
  initialName: string;
  initialTimeZone: string;
  /** First run: guess the device time zone and finish onboarding on save. */
  onboarding?: boolean;
  returnTo?: string;
};

function subscribeNever() {
  return () => {};
}

function deviceTimeZone(): string | null {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || null;
  } catch {
    return null;
  }
}

export default function ProfileForm({ initialName, initialTimeZone, onboarding = false, returnTo = "/" }: Props) {
  const router = useRouter();
  const [name, setName] = useState(initialName);
  // On the first run, suggest the device's time zone (server render keeps the default to avoid a hydration mismatch).
  const suggestedZone = useSyncExternalStore(subscribeNever, () => (onboarding ? deviceTimeZone() ?? initialTimeZone : initialTimeZone), () => initialTimeZone);
  const [chosenZone, setTimeZone] = useState<string | null>(null);
  const timeZone = chosenZone ?? suggestedZone;
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<{ tone: "error" | "ok"; text: string } | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setMessage(null);
    setFieldErrors({});
    try {
      const response = await fetch("/api/settings", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ displayName: name, timeZone, completeOnboarding: onboarding }),
      });
      const result = (await response.json().catch(() => ({}))) as { error?: string; fields?: Record<string, string> };
      if (!response.ok) {
        setFieldErrors(result.fields ?? {});
        setMessage({ tone: "error", text: result.error ?? "저장하지 못했습니다." });
        return;
      }
      if (onboarding) {
        router.replace(returnTo);
        router.refresh();
        return;
      }
      setMessage({ tone: "ok", text: "저장했습니다." });
      router.refresh();
    } catch {
      setMessage({ tone: "error", text: "연결을 확인하고 다시 시도해 주세요." });
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-5" noValidate>
      <div className="space-y-2">
        <label htmlFor="profile-name" className="block text-sm font-medium text-slate-200">이름</label>
        <input id="profile-name" name="displayName" value={name} onChange={(event) => setName(event.target.value)} maxLength={40} required autoComplete="nickname" aria-invalid={Boolean(fieldErrors.displayName)} aria-describedby={fieldErrors.displayName ? "profile-name-error" : "profile-name-help"} className="min-h-12 w-full rounded-xl border border-white/10 bg-[#07101f] px-3 text-base text-slate-100 placeholder:text-slate-600 focus:border-cyan-300/50 focus:outline-none" placeholder="화면에 표시할 이름" />
        {fieldErrors.displayName ? <p id="profile-name-error" className="text-sm text-rose-300">{fieldErrors.displayName}</p> : <p id="profile-name-help" className="text-xs text-slate-500">홈 화면 인사와 메뉴에 표시됩니다.</p>}
      </div>
      <div className="space-y-2">
        <label htmlFor="profile-timezone" className="block text-sm font-medium text-slate-200">시간대</label>
        <TimeZoneSelect id="profile-timezone" name="timeZone" value={timeZone} onChange={setTimeZone} />
        {fieldErrors.timeZone ? <p className="text-sm text-rose-300">{fieldErrors.timeZone}</p> : <p className="text-xs text-slate-500">“오늘”과 날짜 표시가 이 시간대를 기준으로 바뀝니다.</p>}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={pending} className="min-h-12 bg-cyan-300 px-5 text-[#07101f] hover:bg-cyan-200">
          {pending ? <LoaderCircle className="mr-2 h-4 w-4 animate-spin" /> : <Check className="mr-2 h-4 w-4" />}
          {onboarding ? "시작하기" : "저장"}
        </Button>
        {message && <p role="status" aria-live="polite" className={`text-sm ${message.tone === "error" ? "text-rose-300" : "text-emerald-300"}`}>{message.text}</p>}
      </div>
    </form>
  );
}
