import type { Metadata, Viewport } from "next";
import "./globals.css";
import "./components/v2/v2.css";
import "./components/v2/theme-light.css";
import TaskComposer from "./components/v2/tasks/task-composer";

export const metadata: Metadata = {
  title: "Curlio",
  applicationName: "Curlio",
  appleWebApp: { capable: true, title: "Curlio", statusBarStyle: "black-translucent" },
  description: "A private personal operating system for projects, schedules, learning and records.",
  other: {
    "codex-preview": "development",
  },
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
  },
};

/** viewport-fit=cover so env(safe-area-inset-*) is real on iPhone (UX-09). The app does not zoom (user request, 2026-10-26):
 * maximum-scale=1 + user-scalable=no, plus touch-action and the gesturestart guard below for iOS, which ignores the meta. */
export const viewport: Viewport = { width: "device-width", initialScale: 1, maximumScale: 1, userScalable: false, viewportFit: "cover", themeColor: "#141A2E", colorScheme: "dark light" };

// UX-10: Midnight (data-theme="dark") is the default; a stored "light" choice is respected (UX-15: also the status bar colour).
const THEME_BOOT = "document.addEventListener('gesturestart',function(e){e.preventDefault()},{passive:false});try{var l=localStorage.getItem('yj-theme')==='light';document.documentElement.dataset.theme=l?'light':'dark';if(l){var m=document.querySelector('meta[name=theme-color]');if(m)m.setAttribute('content','#F4F3EF')}}catch(e){document.documentElement.dataset.theme='dark'}";
// UX-15: the page colour is known before any stylesheet arrives, so the first painted frame is never white. The same
// values as v2.css (Midnight #141A2E, Light #FFFFFF) and the manifest background, so splash → page → app is one colour.
// UX-18: the start screen (launch-screen.tsx) is inline-styled dark; a Light browser tab repaints it Light before first
// paint. An installed app (standalone) keeps it dark to continue Android's dark system splash, then fades into Light.
// UX-20: the start screen's motion lives here too, so it runs from the first paint (launch-screen.tsx describes it).
// The mark starts where Android's system splash leaves it (centred, the splash icon's size: 32% of a 240dp icon ≈ 77px,
// i.e. 1.75× the 44px mark, 62px right of its lockup place), turns once while it settles, then the name rises; while
// Home keeps loading only the mark turns. Every delay subtracts --launch-e (time since the first start screen painted,
// set by launch-screen.tsx), so a start screen mounted again by a later loading step continues instead of restarting.
const D = (s: number) => `calc(${s}s - var(--launch-e,0s))`;
const LAUNCH_MOTION = "@keyframes curlio-settle{from{transform:translateX(62px) scale(1.75)}}@keyframes curlio-turn{from{transform:rotate(-360deg)}}@keyframes curlio-pop{50%{transform:scale(1.3)}}@keyframes curlio-rise{from{opacity:0;transform:translateY(8px)}}@keyframes curlio-spin{to{transform:rotate(360deg)}}@keyframes curlio-show{to{opacity:1}}"
  + ".yh-launch .yh-moment-orbit{transform-origin:24px 24px}.yh-launch .yh-moment-dot{transform-origin:24px 6px}"
  + `.yh-launch .yh-moment{animation:curlio-settle .7s ${D(.1)} cubic-bezier(.45,.05,.55,.95) both}.yh-launch .yh-moment-orbit{animation:curlio-turn .7s ${D(.1)} cubic-bezier(.45,.05,.55,.95) both,curlio-spin 1.6s ${D(1.4)} cubic-bezier(.45,.05,.55,.95) infinite}.yh-launch .yh-moment-dot{animation:curlio-pop .45s ${D(.75)} ease-in-out}`
  + `.yh-launch-word{animation:curlio-rise .6s ${D(.45)} cubic-bezier(.2,.8,.2,1) both}.yh-launch-foot{animation:curlio-rise .6s ${D(.7)} cubic-bezier(.2,.8,.2,1) both}.yh-launch-wait{animation:curlio-show .3s ${D(1.8)} both}`
  + `@media (prefers-reduced-motion:reduce){.yh-launch .yh-moment,.yh-launch .yh-moment-orbit,.yh-launch .yh-moment-dot,.yh-launch-word,.yh-launch-foot{animation:none}.yh-launch-wait{animation:curlio-show 1ms ${D(1.8)} both}}`;
const PAINT_BOOT = "html{background:#141A2E;color-scheme:dark}html[data-theme=light]{background:#F4F3EF;color-scheme:light}html[data-theme=light] .yh-launch{background:#F4F3EF!important;color:#17181A!important;color-scheme:light!important;--curlio-accent:#C4633A!important;--curlio-quiet:#6E6A63}@media (display-mode:standalone){html[data-theme=light] .yh-launch{background:#141A2E!important;color:#F5F2EC!important;color-scheme:dark!important;--curlio-accent:#E39A5B!important;--curlio-quiet:#9C9890}}" + LAUNCH_MOTION;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" data-theme="dark" suppressHydrationWarning>
      {/* Apply the per-browser theme before first paint so the page never flashes the other theme. Default: Midnight. */}
      <head><link rel="manifest" href="/manifest.webmanifest" crossOrigin="use-credentials" /><style dangerouslySetInnerHTML={{ __html: PAINT_BOOT }} /><script dangerouslySetInnerHTML={{ __html: THEME_BOOT }} /></head>
      <body className="antialiased">{children}
        {/* UX-11: the Tasks dialog lives outside the page tree, so a data refresh (e.g. the 5-minute Gmail check) that
            re-renders a screen can never close it or drop a typed draft. The wrapper only provides the design tokens. */}
        <div className="v2-root v2-overlay-root"><TaskComposer /></div>
      </body>
    </html>
  );
}
