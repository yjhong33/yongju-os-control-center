"use client";
import { useEffect } from "react";
import {isAppleTouchDevice,pendingKeyboardRestore,configuredNavigationScale} from "@/lib/mobile-navigation.mjs";

// Inputs that open an on-screen keyboard. Date/time/select/checkbox open pickers or none, so they never count.
const TEXT_TYPES = new Set(["text", "search", "email", "url", "tel", "password", "number"]);
export function isTextEntry(el: Element | null): boolean {
  if (!el) return false;
  if ((el as HTMLElement).isContentEditable) return true;
  if (el instanceof HTMLTextAreaElement) return !el.readOnly && !el.disabled;
  if (el instanceof HTMLInputElement) return TEXT_TYPES.has((el.getAttribute("type") || "text").toLowerCase()) && !el.readOnly && !el.disabled;
  return false;
}

/**
 * UX-06: hide the bottom 홈·캘린더·프로젝트·설정 tabs while an on-screen keyboard is open, so the field and its save
 * button stay visible. "Open" needs all three: a text field has focus, a touch pointer, and the visible height shrank
 * clearly below the height seen without a focused field (visualViewport on iOS/Android, innerHeight when the page
 * itself resizes). Focus alone (external keyboard, date picker) keeps the tabs. Rotation resets the reference height.
 * The tabs are hidden with visibility/transform only, so the page layout does not move (no repeated jumps).
 */
export default function KeyboardAwareTabs() {
  useEffect(() => {
    const vv = window.visualViewport;
    const baseScale=configuredNavigationScale(document.querySelector<HTMLMetaElement>('meta[name="viewport"]')?.content);
    const coarse = window.matchMedia("(pointer: coarse)");
    const visibleHeight = () => Math.min(window.innerHeight, vv ? vv.height * (vv.scale/baseScale) : window.innerHeight);
    let ref = { w: window.innerWidth, h: Math.max(window.innerHeight, vv?.height ?? 0) };
    let closeDeadline=0;
    let open = false, timer: ReturnType<typeof setTimeout> | undefined;
    const apply = (next: boolean) => {
      if (next === open) return;
      if(open&&!next){
        const bar=document.querySelector<HTMLElement>('.v2-tabs');
        if(bar){
          // Rebuild WebKit's fixed-position anchor while the dock is still hidden.
          const oldPosition=bar.style.position;
          bar.style.position='absolute';void bar.offsetHeight;
          bar.style.position='fixed';void bar.offsetHeight;
          bar.style.position=oldPosition;
          if(isAppleTouchDevice(navigator))bar.style.removeProperty('--v2-visible-lift');
        }
      }
      open = next;
      if (next) document.documentElement.setAttribute("data-keyboard", "open");
      else document.documentElement.removeAttribute("data-keyboard");
    };
    const evaluate = () => {
      clearTimeout(timer);
      // Settle first: keyboards animate, and toggling on every frame would make the page flicker.
      timer = setTimeout(() => {
        if (window.innerWidth !== ref.w) ref = { w: window.innerWidth, h: window.innerHeight };
        if (!isTextEntry(document.activeElement)) {
          if(pendingKeyboardRestore({wasOpen:open,focused:false,baseline:ref.h,visible:visibleHeight(),scale:(vv?.scale??baseScale)/baseScale})){
            if(!closeDeadline)closeDeadline=performance.now()+800;
            if(performance.now()<closeDeadline){evaluate();return;}
          }
          closeDeadline=0;ref.h=Math.max(window.innerHeight,vv?.height??0);apply(false);return;
        }
        closeDeadline=0;
        // Pinch zoom shrinks visualViewport in CSS pixels; it is not an on-screen keyboard.
        const shrunk = ref.h - visibleHeight();
        apply(coarse.matches && shrunk > Math.max(120, ref.h * 0.2));
      }, 120);
    };
    vv?.addEventListener("resize", evaluate);
    window.addEventListener("resize", evaluate);
    window.addEventListener("orientationchange", evaluate);
    document.addEventListener("focusin", evaluate);
    document.addEventListener("focusout", evaluate);
    return () => {
      clearTimeout(timer);
      vv?.removeEventListener("resize", evaluate);
      window.removeEventListener("resize", evaluate);
      window.removeEventListener("orientationchange", evaluate);
      document.removeEventListener("focusin", evaluate);
      document.removeEventListener("focusout", evaluate);
      document.documentElement.removeAttribute("data-keyboard");
    };
  }, []);
  return null;
}
