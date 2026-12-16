"use client";
import useMotionVisit from "./use-motion-visit";
import { useEffect, useRef } from "react";

/**
 * Editorial arrivals (owner reference 2026-12-04: Oura "Blood Pressure Signals" video — "very smooth, varied, especially
 * how things appear"). Each reading block (hero, page head, cover, card, sheet) waits until it crosses the same lower
 * arrival line as SurfaceMotion, then tells its story in order: eyebrow/date → headline (line-by-line sweep, blur to
 * sharp) → figures counting up → body → actions, while chip rows slide in from the right and horizons/scenery settle.
 * Plays once, never rewinds, never touches chart animations (`[data-scroll-reveal]` belongs to SurfaceMotion), and
 * respects system/app Reduce Motion. Only opacity/translate/filter/mask move, so layout never shifts.
 */
const GROUPS = [
  ".home-hero", ".v2-page-head", ".v2-pj-cover", ".v2-30d-header", ".v2-home-sec-head", ".v2-home-todo-card",
  ".record-discovery", ".insight-teaser", ".ii-card", ".ii-tip", ".ii-continuity", ".insight-chapter-detail",
  ".pf-identity", ".pf-round-card", ".pf-section-head", ".v2-project-card", ".v2-pj-card", ".v2-today-card",
  ".v2-panel", ".v2-30d-panel", ".v2-settings-group", ".v2-section-head",
  // Chip rows and tab rails tell their own short story, even inside a bigger block.
  ".pf-tabs", ".v2-30d-tabs", ".ii-tabs", ".v2-project-tabs", ".insight-explorer-rail", ".ii-tips-rail", ".v2-home-todo-which-row",
].join(",");
// Whole cells rise together (box, icon and label), rather than their labels alone.
const CELLS = ".v2-home-todo-cell,.v2-add-tile,.pf-badges > li";
const CHIPS = [
  ".v2-chips > *", ".hh-chip", ".v2-home-todo-which-row > *", ".v2-30d-tabs > *", ".v2-30d-chips > *", ".ii-tabs > *",
  ".ii-tips-rail > *", ".insight-explorer-rail > *", ".pf-tabs > *", ".v2-tabs > *", ".v2-project-tabs > *",
].join(",");
const BEATS = [
  "h1", "h2", "h3", "p", "figcaption", "dt", "dd", "[class*='kicker']", "[class*='eyebrow']", "[class*='title']",
  "[class*='period']", "[class*='meta']", "[class*='-sub']", "[class*='evidence']", "[class*='-date']", "[class*='change']",
  "[class*='number']", "[class*='-rate']", "[class*='-open']", "[class*='mentor']", "[class*='label']", "[class*='-week']",
  "[class*='-stats']", "[class*='-facts']", ".v2-num",
].join(",");
const COUNT = ".v2-num,[class*='number'],[class*='-rate']";
const SETTLE = ".record-discovery,.home-hero,.insight-teaser";
const SKIP = "[data-motion-skip],.reflection-month,output,[data-chart-scrub],form,[contenteditable='true'],[data-scroll-reveal],.v2-skel,[aria-busy='true'],[class*='gauge'],.v2-sr-only";

type Group = { state: "wait" | "armed" | "in" | "done"; next: number; end: number; timer: number };

export default function EditorialMotion({ enabled = true }: { enabled?: boolean }) {
  const visit = useMotionVisit();
  const marker = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const root = marker.current?.closest(".v2-root");
    if (!root || !enabled || !("IntersectionObserver" in window)) return;
    const media = matchMedia("(prefers-reduced-motion: reduce)");
    const reduced = () => media.matches || document.documentElement.dataset.motion === "reduce";
    const groups = new Map<Element, Group>();
    const frames = new Set<number>();
    const restoreCounts = new Set<() => void>();
    let lastReveal = 0, order = 0;

    const owner = (el: Element) => el.parentElement?.closest(GROUPS) ?? null;
    const eligible = (el: HTMLElement, group: Element) => {
      if (el.dataset.edBeat || el.matches(GROUPS) || owner(el) !== group) return false;
      if (el.matches("input,textarea,select,option,[hidden]") || el.closest(SKIP)) return false;
      if (el.querySelector(el.matches(CELLS) ? "[data-scroll-reveal],canvas" : "[data-scroll-reveal],canvas,input,textarea,select")) return false;
      for (let p = el.parentElement; p && p !== group; p = p.parentElement) if ((p as HTMLElement).dataset.edBeat) return false;
      const chip = el.matches(`${CHIPS},${CELLS}`);
      if (!chip && !(el.textContent ?? "").trim()) return false;
      const style = getComputedStyle(el);
      if (style.animationName !== "none" || style.position === "fixed" || style.display === "none" || style.visibility === "hidden") return false;
      return true;
    };
    const kindOf = (el: HTMLElement) => el.matches(CHIPS) ? "chip" : el.matches(CELLS) ? "rise" : parseFloat(getComputedStyle(el).fontSize) >= 19 ? "head" : "rise";
    // Mark (and so hide, while the group waits) every beat the group owns now; returns the newly marked ones.
    // Each beat carries its own state (wait → in → done), so a nested block never plays with its parent.
    const mark = (group: Element, phase: "wait" | "in") => {
      const added: HTMLElement[] = [];
      for (const el of group.querySelectorAll<HTMLElement>(`${CELLS},${CHIPS},${BEATS}`)) {
        if (!eligible(el, group)) continue;
        el.dataset.edBeat = kindOf(el); el.dataset.edS = phase;
        added.push(el);
      }
      return added;
    };
    const owned = (group: Element) => [...group.querySelectorAll<HTMLElement>("[data-ed-beat]")].filter(el => owner(el) === group);
    const settle = (group: Element, state: Group) => {
      state.state = "done"; (group as HTMLElement).dataset.ed = "done";
      for (const el of owned(group)) el.dataset.edS = "done";
    };

    const countUp = (el: HTMLElement, delay: number) => {
      if (!el.matches(COUNT) || parseFloat(getComputedStyle(el).fontSize) < 17) return;
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      let node: Text | null = null;
      for (let n = walker.nextNode(); n; n = walker.nextNode()) if (/\d/.test(n.nodeValue ?? "")) { node = n as Text; break; }
      if (!node) return;
      const text = node.nodeValue ?? "", match = /(\d[\d,]*)(?:\.(\d+))?/.exec(text);
      if (!match) return;
      const target = Number((match[1] + (match[2] ? "." + match[2] : "")).replace(/,/g, "")), decimals = match[2]?.length ?? 0;
      if (!Number.isFinite(target) || target === 0) return;
      const before = text.slice(0, match.index), after = text.slice(match.index + match[0].length);
      const format = (v: number) => before + (decimals ? v.toFixed(decimals) : Math.round(v).toLocaleString("en-US")) + after;
      // Hold the final width so neighbours never move while the figure counts.
      // Read CSS layout units, not the zoomed/transformed screen rectangle (Large text uses CSS zoom).
      const previousMinWidth = el.style.minWidth, previousDisplay = el.style.display;
      const inline = getComputedStyle(el).display === "inline";
      if (inline) el.style.display = "inline-block";
      el.style.minWidth = getComputedStyle(el).width;
      let written = format(0); node.nodeValue = written;
      const textNode = node, start = performance.now() + delay, duration = 1100;
      const restore=()=>{if(textNode.nodeValue===written)textNode.nodeValue=format(target);release();};
      restoreCounts.add(restore);
      const release = () => { el.style.minWidth = previousMinWidth; if (inline) el.style.display = previousDisplay; };
      const step = (now: number) => {
        if (!textNode.isConnected || textNode.nodeValue !== written) { release(); restoreCounts.delete(restore); return; } // React changed it: its value wins.
        const p = Math.min(1, Math.max(0, (now - start) / duration)), eased = 1 - Math.pow(1 - p, 3);
        written = p >= 1 ? text : format(target * eased); textNode.nodeValue = written;
        if (p >= 1) { release(); restoreCounts.delete(restore); return; }
        const id = requestAnimationFrame(t => { frames.delete(id); step(t); }); frames.add(id);
      };
      const id = requestAnimationFrame(t => { frames.delete(id); step(t); }); frames.add(id);
    };

    const sequence = (group: Element, state: Group, beats: HTMLElement[], from: number) => {
      let t = from;
      for (const el of beats) {
        const kind = el.dataset.edBeat;
        el.style.setProperty("--ed-d", `${Math.min(t, 900)}ms`);
        countUp(el, Math.min(t, 900) + 120);
        t += kind === "chip" ? 45 : kind === "head" ? 95 : 65;
      }
      state.next = t;
      const tail = Math.min(t, 900) + (group.matches(SETTLE) ? 2000 : 1150);
      state.end = Math.max(state.end, performance.now() + tail);
      clearTimeout(state.timer);
      state.timer = window.setTimeout(() => settle(group, state), state.end - performance.now());
    };
    const reveal = (group: Element, state: Group) => {
      const now = performance.now();
      order = now - lastReveal < 60 ? order + 1 : 0; lastReveal = now;
      state.state = "in"; (group as HTMLElement).dataset.ed = "in";
      const beats = owned(group);
      for (const el of beats) el.dataset.edS = "in";
      sequence(group, state, beats, Math.min(order * 90, 360));
    };

    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        observer.unobserve(entry.target);
        const state = groups.get(entry.target);
        if (!state || state.state !== "wait" && state.state !== "armed") continue;
        if (owned(entry.target).length) reveal(entry.target, state); else state.state = "armed";
      }
    }, { rootMargin: `0px 0px -${Math.round(innerHeight * .12)}px 0px`, threshold: 0 });

    const watchGroup = (group: Element) => {
      if (groups.has(group)) return;
      const state: Group = { state: "wait", next: 0, end: 0, timer: 0 };
      groups.set(group, state);
      if (mark(group, "wait").length) (group as HTMLElement).dataset.ed = "wait";
      observer.observe(group);
    };
    // Content that arrives after its block (data loads, a habit switch) joins the block's story while it is telling it.
    const joinLate = (group: Element) => {
      const state = groups.get(group);
      if (!state || state.state === "done") return;
      const added = mark(group, state.state === "in" ? "in" : "wait");
      if (!added.length) return;
      if (state.state === "wait") { (group as HTMLElement).dataset.ed = "wait"; return; }
      if (state.state === "armed") { reveal(group, state); return; }
      sequence(group, state, added, 0);
    };
    const scan = (node: Element) => {
      if (node.matches(GROUPS)) watchGroup(node);
      for (const group of node.querySelectorAll(GROUPS)) watchGroup(group);
      const host = node.matches(GROUPS) ? owner(node) : node.closest(GROUPS);
      if (host) joinLate(host);
    };

    const finishAll = () => {
      for(const id of frames)cancelAnimationFrame(id);frames.clear();
      for(const restore of restoreCounts)restore();restoreCounts.clear();
      for (const [group, state] of groups) { clearTimeout(state.timer); settle(group, state); observer.unobserve(group); }
    };
    // A cached page keeps its DOM. Release the old visit's marks before arming it again.
    for(const el of root.querySelectorAll<HTMLElement>('[data-ed-beat]')){delete el.dataset.edBeat;delete el.dataset.edS;el.style.removeProperty('--ed-d');}
    for(const el of root.querySelectorAll<HTMLElement>('[data-ed]'))delete el.dataset.ed;
    if (reduced()) return;
    scan(root);
    const content = new MutationObserver(records => {
      if (reduced()) return;
      const seen = new Set<Element>();
      for (const record of records) for (const node of record.addedNodes) {
        if (!(node instanceof Element) || seen.has(node)) continue;
        seen.add(node); scan(node);
      }
      for (const [group, state] of groups) if (!group.isConnected) { clearTimeout(state.timer); observer.unobserve(group); groups.delete(group); }
    });
    content.observe(root, { childList: true, subtree: true });
    const settings = new MutationObserver(() => { if (reduced()) finishAll(); });
    settings.observe(document.documentElement, { attributes: true, attributeFilter: ["data-motion"] });
    media.addEventListener("change", finishAll);
    return () => {
      content.disconnect(); settings.disconnect(); observer.disconnect(); media.removeEventListener("change", finishAll);
      for (const id of frames) cancelAnimationFrame(id);
      finishAll();
    };
  }, [enabled,visit]);
  return <span ref={marker} hidden aria-hidden="true" />;
}
