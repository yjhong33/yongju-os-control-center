import { DARK_THEME_BOOT } from "@/lib/ui-theme.mjs";
import type { Metadata, Viewport } from "next";
import "./globals.css";
import "./pretendard.css";
import "./components/v2/v2.css";
import "./components/v2/personal-os/personal-os.css";
import "./components/v2/attention/attention.css";
import "./components/v2/theme-ios.css";
import "./components/v2/guest/guest.css";
import "./components/v2/landscape-design.css";
import TaskComposer from "./components/v2/guest/account-composer";

export const metadata: Metadata = {
  title: "30 Days",
  applicationName: "30 Days",
  appleWebApp: { capable: true, title: "30 Days", statusBarStyle: "black-translucent" },
  description: "A private personal operating system for projects, schedules, learning and records.",
  other: {
    "codex-preview": "development",
  },
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
    apple: "/app-icon-maskable-192.png?v=gauge-20261204", // full-bleed tile; app-icon-192 is the rounded tile for the Android start screen
  },
};

/** viewport-fit=cover so env(safe-area-inset-*) is real on iPhone (UX-09). The app does not zoom (user request, 2026-10-26):
 * maximum-scale=1 + user-scalable=no, plus touch-action and the gesturestart guard below for iOS, which ignores the meta. */
export const viewport: Viewport = { width: "device-width", initialScale: 1, maximumScale: 1, userScalable: false, viewportFit: "cover", themeColor: "#101b20", colorScheme: "dark" };

// Owner, 2026-12-01: dark only, before paint; retired light/auto preferences cannot override it.
// No zoom on Galaxy (2026-11-28, user): besides the viewport lock and touch-action, a two-finger touchmove is cancelled, so a
// pinch can't zoom even where Samsung Internet or Chrome's "force enable zoom" overrides the viewport.
// Settings (2026-11-22): text size and reduce motion (yj-prefs, settings/preferences.ts) are applied before first paint too.
// Save feedback (2026-11-17): announce same-origin /api writes as "yj-api-write" events. It must run before any module,
// because data sources keep their own reference to fetch from load time; save-feedback.tsx listens and shows "Saved".
const WRITE_BOOT = "(function(){var f=window.fetch;if(!f||f.__yj)return;var n=0;function e(d){try{window.dispatchEvent(new CustomEvent('yj-api-write',{detail:d}))}catch(x){}}var w=function(i,o){var m=String((o&&o.method)||(i&&typeof i==='object'&&i.method)||'GET').toUpperCase();var u=typeof i==='string'?i:(i&&i.url)||String(i);var p='';try{var q=new URL(u,location.href);if(q.origin===location.origin)p=q.pathname}catch(x){}if(m==='GET'||m==='HEAD'||m==='OPTIONS'||p.indexOf('/api/')!==0)return f.apply(window,arguments);var id=++n;e({id:id,phase:'start',path:p});return f.apply(window,arguments).then(function(r){e({id:id,phase:'end',ok:r.ok,status:r.status,path:p});return r},function(x){e({id:id,phase:'end',ok:false,path:p});throw x})};w.__yj=1;window.fetch=w})();";
// Landscape rotation: one scene per app launch (kept for the session, never the same twice in a row), chosen
// before first paint so the photo never swaps after load. Add a photo by appending [file, home y%, cover y%, top shade]:
// the shade keeps white text readable over a bright daytime sky.
const SCENES: [string, number, number, number][] = [["alpine-dusk", 34, 54, .12], ["meadow-dawn", 46, 58, .12], ["alpine-day", 34, 54, .44], ["meadow-day", 46, 58, .5]];
const SCENE_BOOT = "try{var S=" + JSON.stringify(SCENES) + ",K='yj-scene',d=document.documentElement,n=S.length,i=+sessionStorage.getItem(K);if(!sessionStorage.getItem(K)||!(i>=0&&i<n)){var l=+localStorage.getItem(K);i=Math.floor(Math.random()*n);if(n>1&&i===l)i=(i+1)%n;sessionStorage.setItem(K,i);localStorage.setItem(K,i)}var c=S[i];d.dataset.scene=c[0];d.style.setProperty('--scene-photo',\"url('/scenes/\"+c[0]+\".webp')\");d.style.setProperty('--scene-home-y',c[1]+'%');d.style.setProperty('--scene-cover-y',c[2]+'%');d.style.setProperty('--scene-shade',c[3])}catch(e){}";
const THEME_BOOT = "document.addEventListener('gesturestart',function(e){e.preventDefault()},{passive:false});document.addEventListener('touchmove',function(e){if(e.touches&&e.touches.length>1&&e.cancelable)e.preventDefault()},{passive:false});" + DARK_THEME_BOOT + "try{var q=JSON.parse(localStorage.getItem('yj-prefs')||'{}')||{},r=document.documentElement;if(q.textSize==='small'||q.textSize==='large')r.dataset.text=q.textSize;if(q.reduceMotion===true)r.dataset.motion='reduce';if(/Android/i.test(navigator.userAgent)){r.dataset.os='android';var V='width=device-width, initial-scale=0.94, minimum-scale=0.94, maximum-scale=0.94, user-scalable=no, viewport-fit=cover',a=function(){document.querySelectorAll('meta[name=viewport]').forEach(function(v){if(v.getAttribute('content')!==V)v.setAttribute('content',V)})};a();new MutationObserver(a).observe(document.head,{childList:true})}if(q.mail===false||(q.mail!==true&&'"+__APP_EDITION__+"'==='friends'))r.dataset.mail='off'}catch(e){}" + SCENE_BOOT;
// UX-15: the page colour is known before any stylesheet arrives, so the first painted frame is never white.
// The start screen and installed-app background stay dark, matching the app from the first paint.
// Its motion lives here too, so it runs from the first paint (launch-screen.tsx describes it). Every delay subtracts
// --launch-e (time since the first start screen painted, set by launch-screen.tsx), so a start screen mounted again by a
// later loading step continues instead of restarting.
const D = (s: number) => `calc(${s}s - var(--launch-e,0s))`;
const EASE = "cubic-bezier(.2,.8,.2,1)";
const LAUNCH_MOTION = "@keyframes curlio-ring{from{stroke-dashoffset:1}}@keyframes curlio-dot{0%,40%{transform:scale(0)}70%{transform:scale(1.35)}}@keyframes curlio-rise{from{transform:translateY(8px)}}"
  + "@keyframes curlio-spin{to{transform:rotate(360deg)}}@keyframes curlio-pulse{50%{transform:scale(1.3)}}@keyframes curlio-show{from{opacity:0}to{opacity:1}}@keyframes curlio-breathe{0%,100%{opacity:.55}50%{opacity:1}}"
  + ".yh-launch .yh-moment-dot{transform-origin:38.34px 16.12px}"
  + `.yh-launch .yh-moment-ring{animation:curlio-ring 1.1s ${D(0)} ${EASE} both}.yh-launch .yh-moment-dot{animation:curlio-dot 1.1s ${D(0)} ${EASE} both,curlio-pulse 1.6s ${D(1.4)} ease-in-out infinite}`
  // Waiting: the gauge breathes and its head pulses (2026-12-04 icon B; the old ring orbited).
  + `.yh-launch .yh-moment-orbit{animation:curlio-breathe 1.6s ${D(1.4)} ease-in-out infinite}`
  + `.yh-launch-word{animation:curlio-rise .7s ${D(.35)} ${EASE} both}.yh-launch-foot{animation:curlio-rise .7s ${D(.65)} ${EASE} both}.yh-launch-wait{animation:curlio-show .3s ${D(1.6)} both}.yh-launch-breathe{animation:curlio-breathe 1.6s ${D(1.9)} ease-in-out infinite}`
  + `@media (prefers-reduced-motion:reduce){.yh-launch .yh-moment-ring,.yh-launch .yh-moment-dot,.yh-launch .yh-moment-orbit,.yh-launch-word,.yh-launch-foot,.yh-launch-breathe{animation:none}.yh-launch-wait{animation:curlio-show 1ms ${D(1.6)} both}}`;
// Start screen edge to edge (2026-11-21): iOS paints the status-bar strip and the home-indicator strip with the page
// background, not with the fixed start screen, so the root takes the start screen's colour while it is mounted.
// 2026-11-26: the root takes the ridge's bottom colour (launch-screen.tsx LAUNCH_BASE), the start screen the sky's top colour.
const LAUNCH_ROOT = "html:has(.yh-launch),html:has(.yh-launch) body{background:#1f3a3a!important}";
// First load on a slow connection (2026-11-24): until the stylesheet arrives the page hardly renders new frames, so the
// launch motion sat on its first frame for seconds — a faint ring left of centre, the wordmark still faded out. The
// first frame is now the whole lockup (no fade-ins, only the small rise/turn), and the lockup stays hidden until its
// wordmark exists, so a half-streamed logo never shows. Since the 30 Days rename (2026-11-24) the wordmark is text in
// the system font, so it is there as soon as its element is.
const LAUNCH_WHOLE = ".yh-launch-lockup:not(:has(.yh-launch-word)){visibility:hidden}";
const PAINT_BOOT = LAUNCH_WHOLE + LAUNCH_ROOT + "html{background:#101b20;color-scheme:dark}" + LAUNCH_MOTION;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang={__APP_EDITION__ === "friends" ? "ko" : "en"} data-theme="dark" suppressHydrationWarning>
      {/* Apply dark before first paint and retire obsolete device theme choices. */}
      <head><link rel="manifest" href="/manifest.webmanifest" crossOrigin="use-credentials" /><style dangerouslySetInnerHTML={{ __html: PAINT_BOOT }} /><script dangerouslySetInnerHTML={{ __html: THEME_BOOT }} /><script dangerouslySetInnerHTML={{ __html: WRITE_BOOT }} /></head>
      <body className="antialiased">{children}
        {/* UX-11: the Tasks dialog lives outside the page tree, so a data refresh (e.g. the 5-minute Gmail check) that
            re-renders a screen can never close it or drop a typed draft. The wrapper only provides the design tokens. */}
        <div className="v2-root v2-overlay-root"><TaskComposer /></div>
      </body>
    </html>
  );
}
