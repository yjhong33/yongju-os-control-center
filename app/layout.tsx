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
      <body className="antialiased"><aside role="note" style={{padding:"8px 16px",background:"#eef3f1",color:"#293b35",fontSize:14}}>비공개 개인 사이트 · 새 기록은 본인 계정에 저장됩니다. 출처가 확인된 시험 자료는 <a href="/test-data">테스트 자료 보기</a>에서 따로 볼 수 있고, 출처 미확인 기록은 보존되어 기본 화면에 표시됩니다. 기존 Sites 자료 이전은 아직 이루어지지 않았습니다.</aside><form action="/auth/logout" method="post" style={{display:"inline",marginLeft:12}}><button type="submit">로그아웃</button></form>{children}</body>
    </html>
  );
}
