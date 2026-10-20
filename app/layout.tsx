import type { Metadata } from "next";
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
