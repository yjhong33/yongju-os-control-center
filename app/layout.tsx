import type { Metadata, Viewport } from "next";
import "./globals.css";
import "./components/v2/v2.css";

export const metadata: Metadata = {
  title: "YONGJU OS · 비공개 개인 사이트",
  description: "용주의 프로젝트, 명령, 결과와 승인을 관리하는 개인 운영체제.",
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

const THEME_BOOT = "try{document.documentElement.dataset.theme=localStorage.getItem('yj-theme')==='dark'?'dark':'light'}catch(e){}";

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko" data-theme="light" suppressHydrationWarning>
      {/* Apply the per-browser theme before first paint so the page never flashes the other theme. Default: light. */}
      <head><script dangerouslySetInnerHTML={{ __html: THEME_BOOT }} /></head>
      <body className="antialiased">{children}</body>
    </html>
  );
}
