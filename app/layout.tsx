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

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko">
      <body className="antialiased"><form action="/auth/logout" method="post" style={{display:"inline",marginLeft:12}}><button type="submit">로그아웃</button></form>{children}</body>
    </html>
  );
}
