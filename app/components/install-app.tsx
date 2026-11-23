"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { Download, Share, SquarePlus, X } from "lucide-react";
import { Button } from "@/components/ui/button";

type InstallPromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

const DISMISS_KEY = "yos-install-banner-dismissed";

function subscribeNever() {
  return () => {};
}

function detectPlatform(): "installed" | "ios" | "other" {
  const standalone = window.matchMedia?.("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
  if (standalone) return "installed";
  const ua = navigator.userAgent;
  const ios = /iPhone|iPad|iPod/.test(ua) || (ua.includes("Macintosh") && navigator.maxTouchPoints > 1);
  return ios ? "ios" : "other";
}

function readDismissed() {
  try {
    return localStorage.getItem(DISMISS_KEY) === "1";
  } catch {
    return false;
  }
}

/**
 * Lets people install the web app on their phone without an app store.
 * Android/desktop Chrome: one tap through the browser's install prompt.
 * iPhone Safari: short instructions (Share → Add to Home Screen).
 * `variant="banner"` is dismissible and hides once dismissed; `variant="card"` always shows.
 */
export default function InstallApp({ variant = "card" }: { variant?: "card" | "banner" }) {
  const platform = useSyncExternalStore(subscribeNever, detectPlatform, () => "installed" as const);
  const initiallyDismissed = useSyncExternalStore(subscribeNever, readDismissed, () => true);
  const [dismissed, setDismissed] = useState(false);
  const [prompt, setPrompt] = useState<InstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    const onPrompt = (event: Event) => {
      event.preventDefault();
      setPrompt(event as InstallPromptEvent);
    };
    const onInstalled = () => setInstalled(true);
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (platform === "installed" || installed) {
    return variant === "card" ? <p className="text-sm text-emerald-300">이 기기에 앱으로 설치되어 있습니다.</p> : null;
  }
  if (variant === "banner" && (initiallyDismissed || dismissed)) return null;
  // On browsers that offer neither a prompt nor iOS instructions, only the settings card explains the option.
  if (variant === "banner" && platform !== "ios" && !prompt) return null;

  async function install() {
    if (!prompt) return;
    await prompt.prompt();
    const choice = await prompt.userChoice.catch(() => null);
    if (choice?.outcome === "accepted") setInstalled(true);
    setPrompt(null);
  }

  function dismiss() {
    setDismissed(true);
    try {
      localStorage.setItem(DISMISS_KEY, "1");
    } catch {
      // Hidden for this visit only.
    }
  }

  const body = platform === "ios" ? (
    <ol className="space-y-1.5 text-sm leading-6 text-slate-300">
      <li className="flex items-center gap-2"><span className="text-slate-500">1.</span>Safari 아래쪽의 <Share className="h-4 w-4 text-cyan-300" aria-label="공유" /> 공유 버튼을 누릅니다.</li>
      <li className="flex items-center gap-2"><span className="text-slate-500">2.</span><SquarePlus className="h-4 w-4 text-cyan-300" aria-hidden="true" /> “홈 화면에 추가”를 고릅니다.</li>
    </ol>
  ) : prompt ? (
    <Button type="button" onClick={install} className="min-h-11 bg-cyan-300 text-[#07101f] hover:bg-cyan-200"><Download className="mr-2 h-4 w-4" />앱으로 설치</Button>
  ) : (
    <p className="text-sm leading-6 text-slate-400">Chrome 메뉴(⋮)에서 “앱 설치” 또는 “홈 화면에 추가”를 누르면 됩니다.</p>
  );

  if (variant === "banner") {
    return (
      <section className="relative rounded-2xl border border-cyan-300/20 bg-cyan-300/[.05] p-4 pr-12" aria-label="앱으로 설치">
        <p className="font-medium text-cyan-50">홈 화면에 앱으로 설치하세요</p>
        <p className="mt-1 text-sm text-slate-400">아이콘을 누르면 바로 열립니다. 스토어 설치는 필요 없습니다.</p>
        <div className="mt-3">{body}</div>
        <button type="button" onClick={dismiss} aria-label="설치 안내 닫기" className="absolute right-2 top-2 grid h-10 w-10 place-items-center rounded-xl text-slate-500 hover:bg-white/5 hover:text-slate-200"><X className="h-4 w-4" /></button>
      </section>
    );
  }
  return <div className="space-y-3">{body}</div>;
}
