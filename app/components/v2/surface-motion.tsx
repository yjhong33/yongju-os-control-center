"use client";
import { useEffect, useRef } from "react";

const charts='.discovery-wave-draw,.habit-ribbon,.ii-curve-line,.ii-curve-area,.hm-fill,.v2-30d-bars,.discovery-progress';
const surfaces = '.insight-teaser,.v2-project-card,.v2-pj-card,.v2-home-todo-card,.v2-today-card,.v2-panel,.v2-30d-panel,.ii-continuity,.ii-card,.record-discovery';

/** Reveal actual surfaces as they enter view. Content is never hidden while waiting for JS or an observer. */
export default function SurfaceMotion({ enabled = true }: { enabled?: boolean }) {
 const marker = useRef<HTMLSpanElement>(null);
 useEffect(() => {
  const root = marker.current?.closest('.v2-root');
  if (!root || !enabled || !('IntersectionObserver' in window)) return;
  const preference = matchMedia('(prefers-reduced-motion: reduce)'), seen = new WeakSet<Element>();
  const playing = new Map<Element, Animation>();
  const reduced = () => preference.matches || document.documentElement.dataset.motion === 'reduce';
  const observer = new IntersectionObserver(entries => {
   let order = 0;
   for (const entry of entries) {
    if (!entry.isIntersecting) continue;
    const el = entry.target as HTMLElement;
    observer.unobserve(el);
    if (reduced() || !el.isConnected || el.closest('details:not([open])') || typeof el.animate !== 'function') continue;
    // Avoid double movement where a real surface is already inside another animated surface.
    if (el.parentElement?.closest(surfaces)) continue;
    const animation = el.animate([
     { opacity: .55, translate: '0 18px', scale: '.99' },
     { opacity: 1, translate: '0 0', scale: '1' },
    ], { duration: 560, delay: Math.min(order++ * 70, 210), easing: 'cubic-bezier(.2,.8,.2,1)' });
    playing.set(el, animation);
    animation.onfinish = animation.oncancel = () => playing.delete(el);
   }
  }, { threshold: .08 });
  // Finite chart reveals start when the data enters view, rather than finishing off screen.
  const chartObserver=new IntersectionObserver(entries=>{
   for(const entry of entries){if(!entry.isIntersecting)continue;chartObserver.unobserve(entry.target);
    for(const animation of entry.target.getAnimations({subtree:true})){
     if(animation.effect?.getComputedTiming().iterations===Infinity)continue;
     if(reduced()){animation.finish();continue;}animation.currentTime=0;animation.play();playing.set(entry.target,animation);
    }
   }
  },{threshold:.12});
  const watchedCharts=new WeakSet<Element>();
  const watchChart=(el:Element)=>{if(watchedCharts.has(el))return;watchedCharts.add(el);
   if(!reduced())for(const animation of el.getAnimations({subtree:true}))if(animation.effect?.getComputedTiming().iterations!==Infinity)animation.pause();
   // A clipped path starts with zero visible area: observe its stable SVG/track instead.
   chartObserver.observe(el.closest('svg')??el.parentElement??el);
  };
  const watch = (el: Element) => {
   if(el.matches(charts))watchChart(el);for(const chart of el.querySelectorAll(charts))watchChart(chart);
   if (el.matches(surfaces) && !seen.has(el)) { seen.add(el); observer.observe(el); }
   for (const surface of el.querySelectorAll(surfaces)) if (!seen.has(surface)) {
    seen.add(surface); observer.observe(surface);
   }
  };
  const cancelIfReduced = () => { if (reduced()) for (const animation of playing.values()) animation.cancel(); };
  const content = new MutationObserver(records => {
   for (const record of records) for (const node of record.addedNodes) if (node instanceof Element) watch(node);
  }), settings = new MutationObserver(cancelIfReduced);
  watch(root); content.observe(root, { childList: true, subtree: true });
  settings.observe(document.documentElement, { attributes: true, attributeFilter: ['data-motion'] });
  preference.addEventListener('change', cancelIfReduced);
  return () => {
   content.disconnect(); settings.disconnect(); observer.disconnect(); chartObserver.disconnect();
   preference.removeEventListener('change', cancelIfReduced);
   for (const animation of playing.values()) animation.cancel();
  };
 }, [enabled]);
 return <span ref={marker} hidden aria-hidden="true" />;
}
