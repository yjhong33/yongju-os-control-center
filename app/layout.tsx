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
    apple: "/app-icon-192.png?v=yh-20261029",
  },
};

/** viewport-fit=cover so env(safe-area-inset-*) is real on iPhone (UX-09). The app does not zoom (user request, 2026-10-26):
 * maximum-scale=1 + user-scalable=no, plus touch-action and the gesturestart guard below for iOS, which ignores the meta. */
export const viewport: Viewport = { width: "device-width", initialScale: 1, maximumScale: 1, userScalable: false, viewportFit: "cover", themeColor: "#141A2E", colorScheme: "dark light" };

// UX-10: Midnight (data-theme="dark") is the default; a stored "light" choice is respected (UX-15: also the status bar colour).
const THEME_BOOT = "document.addEventListener('gesturestart',function(e){e.preventDefault()},{passive:false});try{var l=localStorage.getItem('yj-theme')==='light';document.documentElement.dataset.theme=l?'light':'dark';if(l){var m=document.querySelector('meta[name=theme-color]');if(m)m.setAttribute('content','#F4F3EF')}}catch(e){document.documentElement.dataset.theme='dark'}";
// Match the saved theme before CSS or hydration; no separate full-screen launch layer.
const PAINT_BOOT = "html{background:#141A2E;color-scheme:dark}html[data-theme=light]{background:#F4F3EF;color-scheme:light}";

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
