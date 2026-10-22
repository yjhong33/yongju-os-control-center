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
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#0d1112" };

// UX-10: Midnight (data-theme="dark") is the default; a stored "light" choice is respected.
const THEME_BOOT = "try{document.documentElement.dataset.theme=localStorage.getItem('yj-theme')==='light'?'light':'dark'}catch(e){document.documentElement.dataset.theme='dark'}";

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" data-theme="dark" suppressHydrationWarning>
      {/* Apply the per-browser theme before first paint so the page never flashes the other theme. Default: Midnight. */}
      <head><link rel="manifest" href="/manifest.webmanifest" crossOrigin="use-credentials" /><script dangerouslySetInnerHTML={{ __html: THEME_BOOT }} /></head>
      <body className="antialiased">{children}
        {/* UX-11: the Tasks dialog lives outside the page tree, so a data refresh (e.g. the 5-minute Gmail check) that
            re-renders a screen can never close it or drop a typed draft. The wrapper only provides the design tokens. */}
        <div className="v2-root v2-overlay-root"><TaskComposer /></div>
      </body>
    </html>
  );
}
