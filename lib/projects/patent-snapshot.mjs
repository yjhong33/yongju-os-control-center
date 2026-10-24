// 특허 사업화 (UX-04). Read-only survey on 2026-10-20 of the user's Gmail label "Patents" (7 threads, via the Claude
// session's Gmail connection; this static survey is independent of the site's read-only Gmail importer), the user's Notion plan pages, and official notice
// pages found by web search. Only dates, document names, numbers and status are kept; mail bodies, people's names,
// contacts, amounts and attachments are not copied. Not refreshed automatically. Each item links to its original.

export const PATENT_SURVEY = Object.freeze({ surveyedAt: "2026-10-20", label: "Patents", labelThreads: 7 });

const gmail = id => `https://mail.google.com/mail/u/0/#all/${id}`;
const notion = id => `https://www.notion.so/${id}`;

/** The application itself. `certainty`: confirmed = stated in the attorney's mail; expected = derived, not a notice. */
export const PATENT_CASE = Object.freeze({
  number: "제10-2026-0165132호",
  ref: "P26-0135",
  title: "자동 말림 소형화 구조를 가지는 포장재 및 이를 포함하는 제품",
  workingTitle: "일회용 포징지 자동 말림 구조체 (계약 시 가칭)",
  timeline: Object.freeze([
    { sourceId: 'patent-contract-0622', date: "2026-06-22", text: "출원 계약서·견적서 수신 (6/23 수정본 재송부)", certainty: "confirmed", url: gmail("19eedd6d7912012b") },
    { sourceId: 'patent-applicant-0702', date: "2026-07-02", text: "출원인·발명자·비용 처리 방식 정리 메일", certainty: "confirmed", url: gmail("19f21666794d3aa9") },
    { sourceId: 'patent-draft-0731', date: "2026-07-31", text: "명세서 초안 검토 요청 (8/25 재확인 요청)", certainty: "confirmed", url: gmail("19fb701ee08a381a") },
    { sourceId: 'patent-spec-0831', date: "2026-08-31", text: "의견 반영 명세서 수정본 수신·진행 승인 회신 (발명의 명칭 확정)", certainty: "confirmed", url: gmail("19fb701ee08a381a") },
    { sourceId: 'patent-filed-0901', date: "2026-09-01", text: "특허출원 및 우선심사신청 완료 보고 (출원번호 통지)", certainty: "confirmed", url: gmail("1a05acd8c389b2fe") },
    { sourceId: 'patent-priority-0918', date: "2026-09-18", text: "우선심사결정서 접수 · 명의변경 확인 요청에 회신", certainty: "confirmed", url: gmail("1a0b26c91e25fdb0") },
    { sourceId: 'patent-invoice-0921', date: "2026-09-21", text: "출원인변경신청 완료 및 청구서 송부 (확인 후 결제 요청)", certainty: "confirmed", url: gmail("1a0c2a130792acda") },
    { sourceId: 'patent-transfer-1013', date: "2026-10-13", text: "출원인변경 완료 (법인 → 개인 공동 출원인) · 출원사실증명원 수신", certainty: "confirmed", url: gmail("1a133b1434232173") },
    { sourceId: 'patent-exam-expected', date: "2026-11-18", text: "심사 결과 예상 시작 (우선심사결정일로부터 2~3개월이라는 안내 기준 · 통지 아님)", certainty: "expected", url: gmail("1a0b26c91e25fdb0") },
  ]),
});

/** Documents named in the mails. `version` distinguishes drafts from the confirmed version; files stay in Gmail. */
export const PATENT_DOCUMENTS = Object.freeze([
  { date: "2026-06-22", kind: "계약", title: "특허출원 계약서·견적서", version: "6/23 수정 견적서가 최신", url: gmail("19eedd6d7912012b") },
  { date: "2026-07-31", kind: "명세서", title: "명세서 초안", version: "초안 · 의견 표시 후 회신(8/30)", url: gmail("19fb701ee08a381a") },
  { date: "2026-08-31", kind: "명세서", title: "명세서 수정본", version: "확정본 · 출원에 사용", url: gmail("19fb701ee08a381a") },
  { date: "2026-09-01", kind: "통지", title: "출원번호통지서 사본", version: "특허청 발행", url: gmail("1a05acd8c389b2fe") },
  { date: "2026-09-18", kind: "통지", title: "우선심사결정서", version: "특허청 발행", url: gmail("1a0b26c91e25fdb0") },
  { date: "2026-09-21", kind: "청구", title: "출원인변경신청 청구서", version: "결제 여부는 메일로 확인되지 않음", url: gmail("1a0c2a130792acda") },
  { date: "2026-10-13", kind: "증명", title: "출원사실증명원 (출원인 변경 후)", version: "최신", url: gmail("1a133b1434232173") },
]);

/** Requests found in mail or plans. Never auto-registered: the user turns one into a to-do explicitly. */
export const PATENT_REQUESTS = Object.freeze([
  { key: "patent-invoice-0921", title: "출원인변경 청구서 확인·결제 여부 확인", due: null, basis: "9/21 특허법인 메일의 결제 요청 · 이후 결제 확인 메일 없음", certainty: "candidate", url: gmail("1a0c2a130792acda") },
  { key: "patent-exam-result", title: "우선심사 결과 통지 확인", due: "2026-11-18", basis: "결정일(9/18)로부터 2~3개월 안내 기준의 예상일 · 통지 아님", certainty: "candidate", url: gmail("1a0b26c91e25fdb0") },
  { key: "patent-kitech-inquiry", title: "KITECH 기술상담 문의 발송", due: null, basis: "Notion 30일 실행계획: 문의가 Gmail 임시저장 상태로 남아 있음(9/25 기준)", certainty: "candidate", url: notion("3e61b1c9b6f381d8a63ee8066a3d1d25") },
]);

/** Grant programs. Past-year notices are reference only; no 2027 notice has been confirmed. Sources are official pages. */
export const GRANT_PROGRAMS = Object.freeze([
  {
    key: "yechang-2026",
    name: "예비창업패키지 (중소벤처기업부)",
    status: "reference",
    statusLabel: "2026년 공고 · 접수 마감 (참고)",
    notice: "중소벤처기업부 공고 제2026-143호 (수정 공고) · 2차 수정 공고 제2026-207호",
    period: "2026-03-06 ~ 2026-03-24 16:00 (2차: ~03-26)",
    summary: "예비창업자 대상 사업화 자금(평균 0.4억 원)과 창업 프로그램. 온라인 신청(K-Startup).",
    eligibility: [
      "신청자 명의 사업자등록증이 없는지 (공고 기준일 기준)",
      "법인의 법률상 대표권이 없는지 — 법인 관련 이력 확인 필요",
    ],
    documents: ["공고문 첨부 사업계획서(공식 양식)", "공고문에서 요구하는 증빙 서류 — 공고 발표 후 확인"],
    links: [
      { title: "기업마당 공고 (2026 수정 공고)", url: "https://www.bizinfo.go.kr/sii/siia/selectSIIA200Detail.do?pblancId=PBLN_000000000119019" },
      { title: "기업마당 공고 (2026 2차 수정 공고)", url: "https://www.bizinfo.go.kr/sii/siia/selectSIIA200Detail.do?pblancId=PBLN_000000000119859" },
      { title: "K-Startup 누리집 (신청·양식)", url: "https://www.k-startup.go.kr" },
    ],
  },
  {
    key: "yechang-2027",
    name: "예비창업패키지 2027",
    status: "unannounced",
    statusLabel: "공고 미발표",
    notice: null,
    period: null,
    summary: "2026-10-20 기준 2027년 공고는 확인되지 않았습니다. 일정·자격·양식은 공고가 나오면 다시 확인합니다.",
    eligibility: [],
    documents: [],
    links: [{ title: "K-Startup 사업 공고", url: "https://www.k-startup.go.kr" }],
  },
  {
    key: "ip-didimdol",
    name: "IP디딤돌 프로그램 (한국발명진흥회·지역지식재산센터)",
    status: "reference",
    statusLabel: "지역별 상시·차수 모집 (참고)",
    notice: "한국발명진흥회 공고 제2025-171호 2026년도 지역지식재산센터 지원사업 시행계획",
    period: "지역·차수마다 다름 — 신청 지역 센터 공고 확인 필요",
    summary: "아이디어의 권리화와 창업을 변리사·컨설턴트가 돕는 프로그램. 이미 출원한 특허와 후속 아이디어를 구분해 확인.",
    eligibility: ["신청할 지역센터와 지원 대상(예비창업자 등) 확인"],
    documents: ["지역센터 공고의 신청서 양식"],
    links: [{ title: "지역지식재산센터 공지 (RIPC)", url: "https://pms.ripc.org/www/portal/notice/board/14678/boardDetailView.do" }],
  },
]);

/** Related plan pages in Notion (originals only). */
export const PATENT_NOTION = Object.freeze([
  { title: "자동 말림 포장재 사업화 에이전트팀 구축", url: notion("3e31b1c9b6f381389f1ee9a17147479f") },
  { title: "지원사업·투자 스카우트 에이전트 설계", url: notion("3e31b1c9b6f38131b856eb31497f2a8c") },
  { title: "YONGJU OS 30일 실행계획 — Day 0 감사", url: notion("3e61b1c9b6f381d8a63ee8066a3d1d25") },
]);
