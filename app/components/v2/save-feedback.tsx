"use client";
import { useEffect } from "react";

/*
 * App-wide "Saved" feedback (user request 2026-11-17: after Save, nothing visibly changed on most screens).
 * One listener for every save button, instead of editing each form:
 *  1. A click (or form submit) on a button whose label is a save action ("Save…", "Update…", "저장") marks it as the
 *     current save trigger.
 *  2. Same-origin /api writes (POST/PUT/PATCH/DELETE, announced by the boot script in app/layout.tsx) that start within
 *     1.5 s are attached to it. Background syncs (…/sync…) are ignored.
 *  3. When all of them answered 2xx, the button shows "✓ Saved" / "✓ 저장됨" for 2 s (data-save-state, see v2.css). If
 *     the button is gone by then (the form closed), a short toast says the same. Failures change nothing here: each
 *     form already shows its own error, and "Saved" is never shown before the server confirmed it.
 * Buttons can opt out with data-no-save-feedback.
 */
const SAVE_LABEL = /(^|\s)(save|update)\b|저장/i;
const WINDOW_MS = 1500, SHOW_MS = 2000;
type Trigger = { button: HTMLButtonElement; at: number; open: number; failed: boolean; started: boolean; korean: boolean };
let current: Trigger | null = null;
let installed = false;

const isSaveButton = (el: Element | null): el is HTMLButtonElement => {
  if (!(el instanceof HTMLButtonElement) || el.hasAttribute("data-no-save-feedback")) return false;
  if (el.type !== "submit" && el.type !== "button") return false;
  const text = (el.textContent || el.getAttribute("aria-label") || "").trim();
  return text.length > 0 && text.length <= 40 && SAVE_LABEL.test(text) && !/saving|저장 중/i.test(text);
};

function toast(text: string) {
  const root = document.querySelector(".v2-root") ?? document.body;
  let el = root.querySelector<HTMLElement>(":scope > .v2-save-toast");
  if (!el) { el = document.createElement("div"); el.className = "v2-save-toast"; el.setAttribute("role", "status"); el.setAttribute("aria-live", "polite"); root.appendChild(el); }
  el.textContent = text;
  el.dataset.show = "";
  window.clearTimeout(Number(el.dataset.timer || 0));
  el.dataset.timer = String(window.setTimeout(() => { delete el!.dataset.show; }, SHOW_MS));
}

function finish(trigger: Trigger) {
  if (trigger.failed || !trigger.started) return;
  const text = trigger.korean ? "✓ 저장됨" : "✓ Saved";
  const { button } = trigger;
  if (!button.isConnected) { toast(text); return; }
  button.dataset.saveLabel = text;
  button.dataset.saveState = "saved";
  window.clearTimeout(Number(button.dataset.saveTimer || 0));
  button.dataset.saveTimer = String(window.setTimeout(() => { delete button.dataset.saveState; delete button.dataset.saveTimer; }, SHOW_MS));
}

function install() {
  if (installed || typeof window === "undefined") return;
  installed = true;
  const mark = (button: HTMLButtonElement) => {
    current = { button, at: Date.now(), open: 0, failed: false, started: false, korean: /[가-힣]/.test(button.textContent ?? "") };
  };
  document.addEventListener("click", event => {
    const button = (event.target as Element | null)?.closest?.("button") ?? null;
    if (isSaveButton(button) && !button.disabled) mark(button);
  }, true);
  document.addEventListener("submit", event => {
    const submitter = (event as SubmitEvent).submitter ?? null;
    if (isSaveButton(submitter) && (!current || current.button !== submitter || Date.now() - current.at > 50)) mark(submitter);
  }, true);

  // Writes are announced by the boot script in app/layout.tsx (it wraps fetch before any data module keeps a copy).
  const attached = new Map<number, Trigger>();
  window.addEventListener("yj-api-write", event => {
    const d = (event as CustomEvent<{ id: number; phase: "start" | "end"; ok?: boolean; path: string }>).detail;
    if (!d) return;
    if (d.phase === "start") {
      const trigger = current;
      if (!trigger || /\/sync(\b|-)/.test(d.path) || Date.now() - trigger.at >= WINDOW_MS) return;
      trigger.open += 1; trigger.started = true; attached.set(d.id, trigger);
      return;
    }
    const trigger = attached.get(d.id); if (!trigger) return;
    attached.delete(d.id);
    if (!d.ok) trigger.failed = true;
    trigger.open -= 1;
    if (trigger.open === 0) window.setTimeout(() => { if (trigger.open === 0) finish(trigger); }, 60);
  });
}

export default function SaveFeedback() {
  useEffect(() => { install(); }, []);
  return null;
}
