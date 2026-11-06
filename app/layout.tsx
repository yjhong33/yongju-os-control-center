import type { Metadata, Viewport } from "next";
import "./globals.css";
import { AppSplash, MotionBootScript } from "./components/motion-boot";
import NavProgress from "./components/nav-progress";

export const metadata: Metadata = {
  title: "YONGJU OS Control Center",
  description: "용주의 프로젝트, 명령, 결과와 승인을 관리하는 개인 운영체제.",
  other: {
    "codex-preview": "development",
  },
  appleWebApp: {
    capable: true,
    title: "YONGJU OS",
    statusBarStyle: "black",
  },
  icons: {
    icon: [
      { url: "/favicon.svg", type: "image/svg+xml" },
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
    ],
    shortcut: "/favicon.svg",
    apple: "/apple-touch-icon.png",
  },
};

// 모바일 상태바·시작 화면을 앱 배경(--background)과 같은 색으로 맞춘다.
export const viewport: Viewport = {
  themeColor: "#07101f",
  colorScheme: "dark",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko" suppressHydrationWarning>
      <head>
        {/* owner-only 배포라 로그인 쿠키 없이 받으면 매니페스트 대신 로그인 화면이 온다. 쿠키를 함께 보내야 홈 화면 아이콘·시작 화면이 적용된다. */}
        <link rel="manifest" href="/manifest.webmanifest" crossOrigin="use-credentials" />
      </head>
      <body className="antialiased">
        <MotionBootScript />
        <AppSplash />
        <NavProgress />
        {children}
      </body>
    </html>
  );
}
