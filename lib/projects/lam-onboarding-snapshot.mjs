// Lam 온보딩 일정·요청 (UX-02). Read-only survey of the user's Gmail label "LAM RESEARCH" on 2026-10-20 through the
// Claude session's Gmail connection. This historical survey is independent of the site's Gmail importer. Only dates, task names and status are kept;
// Lam mails carry a confidentiality notice, so bodies, contacts, addresses and attachments are not copied here.
// Not refreshed automatically. Recruiting/salary/background-check mails are deliberately left out.

export const ONBOARDING_SURVEY = Object.freeze({
  surveyedAt: "2026-10-20",
  label: "LAM RESEARCH",
  labelThreads: 42,
  studyLabels: ["Study", "Daily"],
});

const gmail = id => `https://mail.google.com/mail/u/0/#all/${id}`;

/** certainty: confirmed = date stated in the mail itself; unconfirmed = date missing or only in a secondary summary. */
export const ONBOARDING_ITEMS = Object.freeze([
  { sourceId: "mail-1a0a806740273bbd-health-reply", date: "2026-09-16", kind: "request", title: "입사 전 건강검진 기관·방문일 회신", due: "2026-09-21 10:00", certainty: "confirmed", status: "회신함 (9/20 예약 완료 메일)", source: "[램리서치-회신필수] 채용 배치 전 건강검진 안내", url: gmail("1a0a806740273bbd") },
  { sourceId: "mail-1a0ade059c22e4a7-first-day", date: "2026-09-17", kind: "schedule", title: "입사일 10/19 09:00 · 근무지 KR-Yongin-02", due: "2026-10-19 09:00", certainty: "confirmed", status: "10/14 시스템에서 재확인", source: "Welcome! New Hire Instructions", url: gmail("1a0ade059c22e4a7") },
  { sourceId: "mail-1a0ade059c22e4a7-forms", date: "2026-09-17", kind: "request", title: "온보딩 계정 활성화 후 기본 정보·서류 제출", due: "메일 수신 후 3일 이내 (날짜 미기재)", certainty: "unconfirmed", status: "10/14 모든 양식 완료 알림", source: "Welcome! New Hire Instructions", url: gmail("1a0ade059c22e4a7") },
  { sourceId: "mail-1a0ade059c22e4a7-preparation", date: "2026-09-17", kind: "request", title: "입사 전 준비: 건강검진 · 자기소개 슬라이드 1장 · 입사 선물 배송지 입력", due: "입사일 전", certainty: "confirmed", status: "완료 여부는 메일로 확인되지 않음", source: "Welcome! New Hire Instructions", url: gmail("1a0ade059c22e4a7") },
  { sourceId: "mail-1a0ade05cad9c86e-day-one", date: "2026-09-17", kind: "request", title: "첫날 준비물 확인 (Prepare for day one)", due: "입사일 전", certainty: "confirmed", status: "온보딩 시스템에서 확인", source: "Things to Prepare for Your First Day", url: gmail("1a0ade05cad9c86e") },
  { sourceId: "mail-1a0c1394251a0309-health-booking", date: "2026-09-20", kind: "schedule", title: "건강검진 예약 완료", due: "방문 일시는 회신 원문 확인 (아침 브리핑의 9/30은 2차 출처)", certainty: "unconfirmed", status: "예약 완료", source: "예약완료_[홍용주 회신]", url: gmail("1a0c1394251a0309") },
  { sourceId: "mail-1a11eda2aaa41809-additional-data", date: "2026-10-09", kind: "reminder", title: "Provide Additional Data 미완료 알림 (9/21·9/28·10/9)", due: null, certainty: "confirmed", status: "10/14 양식 완료로 해소", source: "Your task … is pending", url: gmail("1a11eda2aaa41809") },
  { sourceId: "mail-1a134974fb5baa44-signing", date: "2026-10-12", kind: "reminder", title: "서류 전자서명 요청·연체 알림 (10/12–10/13)", due: null, certainty: "confirmed", status: "10/14 양식 완료로 해소", source: "Documents Pending e-Signing", url: gmail("1a134974fb5baa44") },
  { sourceId: "mail-1a1383de84dce72e-forms-complete", date: "2026-10-14", kind: "schedule", title: "신규 입사 양식 모두 완료 · 입사일 10/19 확정", due: null, certainty: "confirmed", status: "완료", source: "New-Hire forms completed", url: gmail("1a1383de84dce72e") },
  { sourceId: "mail-1a13e72c44a8e55c-offer-signing", date: "2026-10-15", kind: "request", title: "Offer Letter 전자서명 (DocuSign, 10/14·10/15 요청)", due: null, certainty: "unconfirmed", status: "완료 인증 메일은 확인되지 않음", source: "Offer Letter: eSignature", url: gmail("1a13e72c44a8e55c") },
  { sourceId: "mail-1a1383de84dce72e-start-date", date: "2026-10-19", kind: "schedule", title: "입사 (Lam Research Korea · Field Process Engineer)", due: "2026-10-19 09:00", certainty: "confirmed", status: "예정일 도래", source: "New Hire Instructions · New-Hire forms completed", url: gmail("1a1383de84dce72e") },
]);

/** Daily study mails found (separate mails only). Later Days were sent inside the morning diary and are not separate. */
export const STUDY_MAIL_SURVEY = Object.freeze({
  separateMails: 8,
  days: "Day 1·3·4·5·6(원본·보강)·7(보강)·8",
  note: "Day 9 이후 교안은 '용주 아침 다이어리' 메일 안에 다른 내용과 함께 들어 있어 수업 단위로 분리되지 않았습니다.",
});
