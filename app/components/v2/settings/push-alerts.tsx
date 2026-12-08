"use client";
import { useCallback, useEffect, useState } from "react";
import { Bell } from "@phosphor-icons/react/ssr";
import { SwitchRow } from "./settings-list";
import { usePrefs, useT } from "./preferences";
import { notify } from "../notice";

/**
 * 고비 알림 (2026-12-08): one switch on 내 정보. On, this device gets a morning notification on a hard day.
 * iPhone/iPad only allow it in the app added to the Home Screen; there the row says so and stays off.
 */
type State = "hidden" | "install" | "blocked" | "off" | "on" | "busy";

const supported = () => typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
const isIos = () => typeof navigator !== "undefined" && (/iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1));
const fromB64u = (text: string) => { const s = text.replace(/-/g, "+").replace(/_/g, "/"); return Uint8Array.from(atob(s + "=".repeat((4 - (s.length % 4)) % 4)), c => c.charCodeAt(0)); };
const send = (method: "PUT" | "DELETE", body: unknown) => fetch("/api/push/subscription", { method, credentials: "same-origin", cache: "no-store", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });

async function currentSubscription() {
  const registration = await navigator.serviceWorker.getRegistration("/");
  return registration ? registration.pushManager.getSubscription() : null;
}

export function usePushAlerts(english: boolean) {
  const [state, setState] = useState<State>("hidden");
  useEffect(() => {
    let alive = true;
    if (!supported()) { setState(isIos() ? "install" : "hidden"); return; }
    void (async () => {
      try {
        const sub = await currentSubscription();
        if (!alive) return;
        if (sub) {
          setState("on");
          // Quietly re-tell the server about this device (it forgets devices the push service reports gone).
          const json = sub.toJSON();
          void send("PUT", { endpoint: json.endpoint, keys: json.keys, lang: english ? "en" : "ko" }).catch(() => undefined);
        } else setState(Notification.permission === "denied" ? "blocked" : "off");
      } catch { if (alive) setState("off"); }
    })();
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- read once; language changes go with the next switch
  }, []);
  const turnOn = useCallback(async () => {
    setState("busy");
    try {
      // The permission prompt must come straight from the tap.
      const permission = await Notification.requestPermission();
      if (permission !== "granted") { setState(permission === "denied" ? "blocked" : "off"); return false; }
      const registration = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
      await navigator.serviceWorker.ready;
      const key = await fetch("/api/push/key", { credentials: "same-origin", cache: "no-store" }).then(r => r.ok ? r.json() as Promise<{ publicKey: string }> : Promise.reject(new Error("key")));
      const sub = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: fromB64u(key.publicKey) });
      const json = sub.toJSON();
      const saved = await send("PUT", { endpoint: json.endpoint, keys: json.keys, lang: english ? "en" : "ko" });
      if (!saved.ok) { await sub.unsubscribe().catch(() => undefined); throw new Error("save"); }
      setState("on");
      return true;
    } catch { setState(supported() && Notification.permission === "denied" ? "blocked" : "off"); return false; }
  }, [english]);
  const turnOff = useCallback(async () => {
    setState("busy");
    try {
      const sub = await currentSubscription();
      if (sub) { const endpoint = sub.endpoint; await sub.unsubscribe(); await send("DELETE", { endpoint }).catch(() => undefined); }
      setState("off");
      return true;
    } catch { setState("on"); return false; }
  }, []);
  return { state, turnOn, turnOff };
}

export default function PushAlertsRow() {
  const t = useT();
  const prefs = usePrefs();
  const { state, turnOn, turnOff } = usePushAlerts(prefs.english);
  if (state === "hidden") return null;
  const label = state === "install" ? t("Hard-day alerts (Home Screen app)", "고비 알림 (홈 화면 앱에서)")
    : state === "blocked" ? t("Hard-day alerts (allow in Settings)", "고비 알림 (설정에서 허용)")
    : t("Hard-day alerts", "고비 알림");
  return <SwitchRow icon={Bell} tone="butter" label={label} checked={state === "on"} disabled={state === "install" || state === "blocked" || state === "busy"}
    onChange={next => { void (next ? turnOn() : turnOff()).then(ok => { if (!ok) notify(next ? t("Couldn't turn on alerts", "알림을 켜지 못했어요") : t("Couldn't turn off alerts", "알림을 끄지 못했어요")); }); }} />;
}
