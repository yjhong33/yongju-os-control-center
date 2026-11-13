"use client";
import { useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, X } from "lucide-react";
import { TopLayer } from "./attention-sheet";

const REASONS: Record<string, string> = {
  gmail_modify_not_granted: "Google didn’t give edit access. On Google’s screen, tick the box for Gmail, then try again.",
  gmail_oauth_denied: "Cancelled on Google’s screen. Nothing changed.",
  gmail_account_mismatch: "That Google account isn’t the one you sign in with. Choose the same account and try again.",
  gmail_oauth_state_invalid: "That Google sign-in expired. Start again from Delete.",
  gmail_scope_insufficient: "Google returned a permission this app doesn’t use. Try again and allow only Gmail.",
};

/**
 * After Google's consent screen the server sends the owner back with ?delete=on or ?gmail_error=<code> (2026-11-12).
 * Says what happened once, then removes the parameters from the address.
 */
export default function GmailReturnNotice() {
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  useEffect(() => {
    const url = new URL(window.location.href);
    const error = url.searchParams.get("gmail_error"), on = url.searchParams.get("delete") === "on";
    if (!error && !on && url.searchParams.get("gmail") !== "authorized") return;
    const next = error ? { ok: false, text: REASONS[error] ?? `Couldn’t connect Gmail (${error}). Try again.` }
      : on ? { ok: true, text: "Delete is on. Deleted mail goes to Gmail Trash." } : { ok: true, text: "Gmail is connected." };
    for (const key of ["gmail_error", "delete", "gmail"]) url.searchParams.delete(key);
    window.history.replaceState(window.history.state, "", url);
    const timer = window.setTimeout(() => setNotice(next), 0);
    return () => window.clearTimeout(timer);
  }, []);
  useEffect(() => { if (!notice) return; const timer = window.setTimeout(() => setNotice(null), notice.ok ? 4000 : 9000); return () => window.clearTimeout(timer); }, [notice]);
  if (!notice) return null;
  const Icon = notice.ok ? CheckCircle2 : AlertCircle;
  return <TopLayer><div className="v2-gmail-notice" role={notice.ok ? "status" : "alert"} data-ok={notice.ok || undefined}>
    <Icon size={20} aria-hidden="true" /><p>{notice.text}</p>
    <button type="button" aria-label="Dismiss" onClick={() => setNotice(null)}><X size={18} aria-hidden="true" /></button>
  </div></TopLayer>;
}
