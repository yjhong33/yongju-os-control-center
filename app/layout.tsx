import type { Metadata, Viewport } from "next";
import { getAppConfig } from "@/lib/app/config";
import PwaRegister from "@/app/components/pwa-register";
import "./globals.css";

export async function generateMetadata(): Promise<Metadata> {
  const config = getAppConfig();
  const service = config.edition === "service";
  return {
    title: service ? config.appName : "YONGJU OS Control Center",
    description: service ? "오늘 할 일, 목표, 메모와 학습 기록을 한곳에서 이어 가는 개인 기록 앱." : "용주의 프로젝트, 명령, 결과와 승인을 관리하는 개인 운영체제.",
    other: {
      "codex-preview": "development",
    },
    icons: {
      icon: "/favicon.svg",
      shortcut: "/favicon.svg",
      ...(service ? { apple: "/icons/apple-touch-icon.png" } : {}),
    },
    ...(service
      ? {
          manifest: "/manifest.webmanifest",
          appleWebApp: { capable: true, title: config.appName, statusBarStyle: "black-translucent" as const },
        }
      : {}),
  };
}

export const viewport: Viewport = {
  themeColor: "#07101f",
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const config = getAppConfig();
  return (
    <html lang="ko">
      <body className="antialiased">
        {children}
        {config.features.offlineApp && <PwaRegister />}
      </body>
    </html>
  );
}
