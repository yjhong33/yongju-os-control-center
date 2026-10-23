import type { Metadata, Viewport } from "next";
import "./globals.css";
import "./components/v2/v2.css";
import TaskComposer from "./components/v2/tasks/task-composer";

export const metadata: Metadata = {
  title: "YH manager",
  applicationName: "YH manager",
  appleWebApp: { capable: true, title: "YH manager", statusBarStyle: "black-translucent" },
  description: "A private personal operating system for projects, schedules, learning and records.",
  other: {
    "codex-preview": "development",
  },
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
  },
};

/** viewport-fit=cover so env(safe-area-inset-*) is real on iPhone (UX-09). Pinch zoom stays allowed (no maximum-scale). */
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#0E0F11", colorScheme: "dark light" };

// UX-10: Midnight (data-theme="dark") is the default; a stored "light" choice is respected (UX-15: also the status bar colour).
const THEME_BOOT = "try{var l=localStorage.getItem('yj-theme')==='light';document.documentElement.dataset.theme=l?'light':'dark';if(l){var m=document.querySelector('meta[name=theme-color]');if(m)m.setAttribute('content','#F2F2EF')}}catch(e){document.documentElement.dataset.theme='dark'}";
// UX-15: the page colour is known before any stylesheet arrives, so the first painted frame is never white. The same
// values as v2.css (Midnight #0E0F11, Light #F2F2EF) and the manifest background, so splash → page → app is one colour.
// UX-18: the start screen (launch-screen.tsx) is inline-styled dark; a Light browser tab repaints it Light before first
// paint. An installed app (standalone) keeps it dark to continue Android's dark system splash, then fades into Light.
const PAINT_BOOT = "html{background:#0E0F11;color-scheme:dark}html[data-theme=light]{background:#F2F2EF;color-scheme:light}html[data-theme=light] .yh-launch{background:#F2F2EF!important;color:#17181A!important;color-scheme:light!important}@media (display-mode:standalone){html[data-theme=light] .yh-launch{background:#0E0F11!important;color:#ECECEE!important;color-scheme:dark!important}}";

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
