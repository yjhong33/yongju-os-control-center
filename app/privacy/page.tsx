import Link from "next/link";
import { env } from "cloudflare:workers";
import { ChevronLeft } from "lucide-react";
import { getAppConfig } from "@/lib/app/config";

export const dynamic = "force-dynamic";

const EFFECTIVE_DATE = "2026년 11월 22일";

export default function PrivacyPage() {
  const config = getAppConfig();
  const contact = env.SUPPORT_EMAIL?.trim();

  return (
    <main className="min-h-screen bg-[#07101f] px-4 py-8 text-slate-100">
      <article className="mx-auto max-w-2xl space-y-7">
        <Link href="/" className="inline-flex items-center gap-1 text-sm text-slate-400 hover:text-slate-200"><ChevronLeft className="h-4 w-4" />{config.appName}</Link>
        <header className="space-y-2">
          <h1 className="text-2xl font-semibold tracking-tight">개인정보 안내</h1>
          <p className="text-sm text-slate-500">시행일 {EFFECTIVE_DATE}</p>
          <p className="text-sm leading-7 text-slate-300">{config.appName}는 지인 몇 명이 함께 쓰는 개인 기록 앱입니다. 어떤 정보를 왜 저장하고, 어떻게 지울 수 있는지 설명합니다.</p>
        </header>

        <Section title="저장하는 정보">
          <li><b>Google 계정 정보:</b> 이메일 주소, 이름, Google이 정한 계정 고유 번호. 로그인과 계정 구분에만 씁니다.</li>
          <li><b>직접 입력한 기록:</b> 목표, 프로젝트, 메모, 학습일지 등 앱에 남긴 내용.</li>
          <li><b>설정:</b> 표시 이름과 시간대.</li>
          <li><b>로그인 상태:</b> 로그인을 유지하는 쿠키 1개. 서버에는 이 값을 알아볼 수 없게 바꾼 해시만 저장합니다.</li>
        </Section>

        <Section title="저장하지 않는 정보">
          <li>비밀번호, 전화번호, 주소, 위치, 연락처, 광고 식별자, 결제 정보.</li>
          <li>광고나 방문 분석 도구를 쓰지 않습니다.</li>
        </Section>

        <Section title="이용 목적과 공개 범위">
          <li>저장한 정보는 앱 기능을 제공하는 데에만 씁니다.</li>
          <li>내 기록은 내 계정으로 로그인했을 때만 보입니다. 다른 사용자에게 보이지 않습니다.</li>
          <li>제3자에게 판매하거나 제공하지 않습니다.</li>
        </Section>

        <Section title="보관 위치">
          <li>Cloudflare(Workers, D1)에 저장되며, 서버가 대한민국 밖에 있을 수 있습니다.</li>
          <li>Google 로그인은 Google이 처리합니다.</li>
        </Section>

        <Section title="삭제">
          <li>설정 → 계정 삭제에서 계정과 모든 기록을 바로 지울 수 있습니다. 지운 기록은 되돌릴 수 없습니다.</li>
          <li>로그인 쿠키는 로그아웃하면 지워지고, 사용하지 않으면 30일 뒤 만료됩니다.</li>
        </Section>

        <Section title="문의">
          <li>{contact ? <>질문이나 삭제 요청은 <span className="select-all text-slate-100">{contact}</span>로 보내 주세요.</> : "질문이나 삭제 요청은 앱을 알려 준 운영자에게 직접 연락해 주세요."}</li>
        </Section>
      </article>
    </main>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="text-base font-semibold text-slate-100">{title}</h2>
      <ul className="list-disc space-y-2 pl-5 text-sm leading-7 text-slate-300">{children}</ul>
    </section>
  );
}
