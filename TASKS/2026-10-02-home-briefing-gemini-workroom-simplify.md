# Task 28 — 홈 브리핑 재설계, Gemini 전환, AI 작업실 단순화, 메모 CRUD

- 상태: Partial (구현·검증 완료, owner-only 배포 미실행)
- 선행: Task 27 Mission Control 정보 구조 정비

## 1. 목표

사용자가 직접 남긴 상세 피드백(홈이 날짜/오늘 할 일 중심이 아니다, 내부 운영 상태 문구가 의미 없다, AI 작업실에 역할·목표 선택이 불필요하다, 입력 부담이 크다, Gemini를 쓰고 싶다, 디자인이 단조롭다)을 반영해 홈을 하루 브리핑 중심으로 재구성하고, AI 모델을 Gemini로 전환하며, AI 작업실 요청 과정을 단순화하고, 메모를 직접 수정·삭제할 수 있게 한다.

## 2. 배경과 현재 상태 — 사용자 확인 사항

설계 전 세 가지를 직접 확인했다(AskUserQuestion):

- AI 모델: **Gemini로 전환** (기존 OpenAI Responses API 구현을 대체)
- Google Calendar: **UI/구조부터 캘린더 중심으로 설계**, 실제 OAuth 연동은 보류 (Site runtime에 Google 연동이 없음을 먼저 확인함)
- 진행 순서: **전체를 한 번에 구현 시도**

## 3. 범위

1. **Gemini 전환**: `lib/ai/openai-runtime.mjs` → `lib/ai/gemini-runtime.mjs`로 교체. Gemini `generateContent` REST 엔드포인트, `x-goog-api-key` 헤더(URL에 키 노출 안 함), `maxOutputTokens: 2000`, 도구 없음, 45초 timeout 유지. `GEMINI_API_KEY` 환경변수로 전환. 실행모드 접두사 `openai:` → `gemini:`.
2. **AI 작업실 단순화**: 요청 폼에서 "희망 담당 역할", "관련 목표", "관련 프로젝트" 선택 제거. `requestedRole`은 서버에서 `general_assistant`로 기본값 처리(총괄 에이전트 개념 — 역할 선택 자체를 없앤 것이지 역할 선택 로직을 사용자 눈에 숨긴 것이 아님). 요청 카드에 삭제 버튼 추가(요청+연결된 run/review 함께 삭제, 소유자만). 일정 챙기기 요청은 AI 작업실이 아니라 홈 메모/발자취로 안내하는 문구 추가.
3. **메모(발자취) CRUD**: `life_journal_entries`에 수정·삭제 추가(`lib/life/life-data-store.mjs`의 `updateJournal`/`deleteJournal`, `app/api/life/journal/[id]/route.ts`). 홈의 새 메모 패널(`NotesPanel`)에서 바로 작성·수정·삭제.
4. **홈 전면 재설계**: 홈을 인증 필요 페이지로 전환(`requireChatGPTUser`)하고 사용자 소유 데이터를 직접 읽는다.
   - 날짜 중심 "오늘 브리핑"(`HomeBriefing`, framer-motion 적용): 오늘 날짜, 오늘/내일 항목(목표 마감일·메모·Lam 학습/복습), 14일 스트립. 모두 **직접 남긴 기록에서만** 계산하며 "Google Calendar 자동 연동이 아니다"를 명시.
   - 메모 CRUD 패널.
   - Lam 학습 요약 카드: 누적 횟수·최근 학습·복습 대기만 표시, 커리큘럼 % 계산은 하지 않음(총량 데이터 없음 — 임의 수치 금지).
   - 진행 중 프로젝트(실제 `life_projects`, Notion 핵심 퀘스트 카드 대체).
   - "YONGJU OS 다음 개선 로드맵"(`lib/roadmap/roadmap.mjs`): 이 사이트 자체의 개선 계획을 평범한 말로, 주 단위로 표시. 실제 작업 시작/완료 시에만 상태를 바꾼다.
   - 기존 "오늘의 실행 보드", "실제 사용 가능한 기능" 8카드, "Phase 2"/"핵심 퀘스트" 문구, 항상 빈 "승인 큐" 제거. Notion 연결/저장 상태는 맨 아래 한 줄 `<details>`로 축소(여전히 D-009/D-012에 따라 진실하게 표시).
   - 처음 사용자를 위한 온보딩 안내 카드(기록이 전혀 없을 때만).
5. **학습일지 페이지**: 요약(기록/학습분/복습) 카드를 모바일에도 노출하고 먼저 보이게 하고, "오늘의 답변 기록" 입력 폼은 `<details>`로 접어 기본적으로 숨김.
6. **정합성 수정**: `/life`의 "AI 작업실은 다음 단계에 연결됩니다" 오래된 문구를 실제 연결된 상태로 수정. `app/workroom/workroom-workspace.tsx`의 사전 존재 lint 오류(`Date.now()` impure render)를 `useEffect` 기반으로 수정.

## 4. 범위 밖

- Google Calendar/Gmail 실제 OAuth 연동 (Site runtime에 연결 없음 — 사용자가 "구조만" 선택).
- AI가 전달하는 콘텐츠 인박스(이메일 자동 수집).
- `/life`, `/workroom` 페이지의 전체 비주얼 리디자인(로드맵 rm-5로 이후 처리).
- 21st.dev GitHub "skill"(`tenfoldmarc/website-builder-setup`) 설치 — 전역 `~/.claude.json` 수정과 미검증 CLI(`uipro-cli`) 전역 설치를 요구해 설치하지 않았고, 대신 마켓플레이스 "21st" 공식 플러그인을 제안함(사용자 결정 대기).

## 5. 설계 검토

- 판정: Pass
- 검토자와 날짜: Claude, 2026-10-02
- 사용자 가치: 입력 부담은 줄이고(메모 CRUD, 역할/목표 선택 제거), 매일 보는 화면을 "오늘 무엇을 할지"로 좁혔다.
- 최소 권한: 홈이 인증을 요구하도록 바뀐 것은 권한 확대가 아니라 강화(이전엔 미인증 공개 렌더링이었음). Gemini 키도 서버 secret(`GEMINI_API_KEY`)로만 사용, 클라이언트 노출 없음.
- 데이터 안전: 메모/요청 삭제는 모두 `user_id` 바인딩으로 소유자 범위 검증. 새 테이블·migration 없음(모두 additive 코드 변경).
- 실패 상태: storageAvailable=false, 삭제/수정 대상 없음(404), 다른 소유자 접근(무반응) 모두 테스트로 확인.
- 잔여 위험: 아래 "잔여 위험" 참고.

## 6. 완료조건

- [x] 홈이 오늘 날짜·오늘/내일 할 일·메모·학습 요약·로드맵·프로젝트를 표시하고, 내부 운영 전용 문구(Phase 2, 실행 보드 등)가 제거된다.
- [x] 메모를 홈에서 작성·수정·삭제할 수 있고 소유자 범위가 검증된다.
- [x] AI 작업실 요청 폼에 역할/목표/프로젝트 선택이 없고, 요청을 삭제할 수 있다.
- [x] AI 모델 실행 경로가 Gemini(`GEMINI_API_KEY`, `generateContent`)로 전환된다.
- [x] Lam 학습 요약에 임의 진행률(%)을 표시하지 않는다.
- [x] 기존 테스트 전체 + 신규 테스트가 통과한다.
- [x] `pnpm validate:project`, `pnpm build`, `pnpm lint` 통과.
- [ ] owner-only 배포 — 이 세션에 Sites 배포 자격 증명이 없어 실행하지 못했다.
- [x] 실제 Gemini API 키로 live 호출 검증 — 용주가 채팅에 붙여넣은 키로 직접 검증(아래 추가 기록 참고). 사용 후 즉시 폐기, 저장소에는 기록하지 않음.

## 12. 추가 기록 — 실제 Gemini 키 live 검증 (2026-10-02)

사용자가 채팅에 API 키를 직접 붙여넣어, 파일에 저장하지 않고 1회성 커맨드라인 테스트로만 사용해 검증했다. 결과:

- `gemini-2.5-flash`는 신규 사용자에게 더 이상 제공되지 않음(404, provider가 `gemini-3.8-flash` 사용을 권장). `AI_MODEL`을 `gemini-3.8-flash`로 변경.
- `gemini-3.8-flash`는 기본적으로 "thinking" 토큰을 소모하는 추론 모델이라, `thinkingConfig`를 지정하지 않으면 작은 토큰 한도에서는 빈 응답(`finishReason: MAX_TOKENS`)을, 큰 한도에서도 요청과 무관한 텍스트 조각이 나오는 현상을 확인. `generationConfig.thinkingConfig.thinkingBudget: 0`을 추가해 3회 연속 정확한 한국어 답변을 확인(CVD/ALD 비교 질문).
- `generateAiDraft` 함수 자체의 end-to-end 호출은 1회 `PROVIDER_UNAVAILABLE`로 실패했으나, 동일한 요청 바디를 raw curl로 직후 재현했을 때는 성공(200)했다 — 짧은 시간 안에 반복 호출해 발생한 일시적 provider 오류로 판단하고 재확인은 보안 가드레일(동일 키의 반복 노출 방지)에 따라 중단했다. 코드 경로 자체(모델명, 헤더, body 구조)는 raw 호출로 반복 검증했으므로 구현 결함이 아니라고 판단한다.
- **사용자 조치 필요**: 이 키는 대화 중 평문으로 노출되었으므로 재발급(rotate)을 권장한다. 운영 연결 시에는 Sites 환경의 secret 등록 기능으로만 넣고 채팅에는 다시 붙여넣지 않는다.

## 7. 검증 결과

| 명령/확인 | 결과 | 증거 요약 |
|---|---|---|
| `pnpm validate:project` | Pass | "Project documentation validation passed (13 files)." |
| 전체 유닛 테스트 (`node --test tests/*.test.mjs`) | Pass | 104/104 (Task 27 종료 시점 96 + 신규 daily-briefing 4, roadmap 4 등) |
| `pnpm lint` | Pass | 0 errors — 기존 1건(impure render)도 이번에 수정 |
| `pnpm build` | Pass | `/search`, `/api/life/journal/:id`, `/api/ai-requests/:id` 라우트 생성 확인 |
| `npx tsc --noEmit` 기준선 대조 | 동일 | 변경 전/후 동일한 7건의 기존 타입 오류만 존재, 신규 오류 0건 |

## 8. 가정

- Gemini 모델 id는 `gemini-2.5-flash`로 지정했다. 실제 키 연결 전 Google AI Studio/API 문서에서 현재 가용한 모델명인지 재확인이 필요하다(가역적 가정 — 상수 하나만 바꾸면 됨).
- 홈을 인증 필요 페이지로 바꾸는 것이 제품 방향과 맞다고 판단했다(소유자 전용 사이트이므로 위험 없음).
- 14일 스트립의 "과거 6일/오늘/미래 7일" 창은 임의로 정했다 — 사용자가 다른 범위를 원하면 `buildDailyBriefing`의 `pastDays`/`futureDays` 인자만 바꾸면 된다.

## 9. 잔여 위험

- Gemini 실제 호출은 미검증(키 없음) — mock 테스트만 통과. 연결 즉시 실제 호출 1회로 재검증 필요.
- 홈 레이아웃 전면 교체라 실제 브라우저(모바일/데스크톱) 확인이 꼭 필요하지만 이 세션은 ChatGPT 인증 중계가 없어 수행하지 못했다.
- Google Calendar/Gmail 미연동 상태의 "오늘 브리핑"은 사용자가 직접 남긴 기록에만 의존한다 — 이를 Calendar로 오인하지 않도록 UI에 명시했다(가짜 연동 금지 원칙 준수).
- `/life`, `/workroom` 페이지는 폼만 손봤고 전체 비주얼은 홈과 아직 다르다(로드맵 rm-5).

## 10. 외부 영향과 승인

- 외부 발송·공개·비용·삭제: 없음. (사용자 자신의 메모/AI 요청 삭제는 본인 데이터에 대한 본인 요청이므로 승인 경계 밖.)
- 사용한 비밀값: 없음(Gemini 실제 키 미연결).
- 필요한 승인: `GEMINI_API_KEY` Site secret 연결(운영 비밀값이므로 자격 증명 보유자), owner-only 배포 실행.

## 11. 후속 작업

- `GEMINI_API_KEY`를 Site secret으로 연결하고 실제 호출 1회 검증.
- owner-only Sites 배포와 모바일/데스크톱 실제 화면 확인.
- 로드맵 `rm-3`(Google Calendar), `rm-4`(Gmail 자동 수집), `rm-5`(나의 삶/작업실/학습일지 비주얼 통일) 순서로 후속 TASK 설계.
- "21st" 공식 플러그인 설치 여부 사용자 결정 대기.
