"use client";
import Link from "next/link";
import AppShell from "@/app/components/v2/app-shell";
import { PrivateReadState, usePrivateRead } from "@/app/components/v2/private-read";

type TestRecord = { type: string; id: string; title: string; detail: string | null; occurredAt: string; archivedAt: string | null; related: string | null; evidence: string; readOnly: true };
type Result = { ok: true; items: TestRecord[]; count: number };
const labels: Record<string, string> = { project: "프로젝트", goal: "목표", journal: "메모", library: "자료", lam: "Lam 리터치 기록", weekly: "주간 컨셉" };

export default function TestDataPage() {
  const read = usePrivateRead<Result>("/api/account/test-data");
  return <AppShell active="none" maxWidth={900}>
    <header className="v2-page-head">
      <div><h1 className="v2-h1">테스트 자료 보기</h1><p className="v2-meta" style={{ margin: 0 }}>기록은 읽기 전용입니다. 여기 표시된 자료와 연결 관계는 삭제·수정하지 않습니다.</p></div>
      <Link href="/" className="v2-btn">홈으로</Link>
    </header>
    <PrivateReadState read={read} />
    {read.data && <>
      <p className="v2-alert v2-alert-info" role="note">{read.data.count}건 · 저장된 명시적 출처 근거로 확인된 시험 자료만 표시합니다. 근거가 없는 기존 기록은 출처를 추정하지 않고 일반 화면에 남겨 두었습니다.</p>
      {read.data.items.length === 0 ? <p className="v2-empty">현재 확인된 테스트 자료가 없습니다.</p> : <div className="v2-stack">
        {read.data.items.map(item => <article key={`${item.type}:${item.id}`} className="v2-panel">
          <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}><span className="v2-section-label">{labels[item.type] ?? "기록"} · 확인된 테스트 자료</span><time className="v2-meta">{item.occurredAt}</time></div>
          <h2 className="v2-h2" style={{ marginTop: 8 }}>{item.title}</h2>
          {item.detail && <p className="v2-body" style={{ whiteSpace: "pre-wrap" }}>{item.detail}</p>}
          {item.related && <p className="v2-meta">저장된 관계: {item.related}</p>}
          {item.archivedAt && <p className="v2-meta">기존 보관 상태: 보관됨</p>}
        </article>)}
      </div>}
    </>}
  </AppShell>;
}
