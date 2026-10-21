import type { Metadata, Viewport } from "next";
import "./globals.css";
import "./components/v2/v2.css";

export const metadata: Metadata = {
  title: "YONGJU OS",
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
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover" };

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
      <head><script dangerouslySetInnerHTML={{ __html: THEME_BOOT }} /></head>
      <body className="antialiased">{children}</body>
    </html>
  );
}
