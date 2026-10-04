# REDESIGN-001 · YONGJU OS 전면 재설계 (설계 산출물)

> **설계 전용.** 이 브랜치는 문서와 목업만 추가한다. 앱 코드, D1 schema·데이터, 인증, 배포 설정은 바꾸지 않았다. 모든 API는 Codex용 **제안 계약**이고 구현된 것은 없다.

- 기준 브랜치: `origin/main` @ `9e6f16a` (PR #40, #41 병합 상태)
- 보존한 변경: push되지 않은 Task 29 (`claude/ready-003-frontend` @ `7ea7370`, 백업 `backup/task-29-7ea7370`). 이 브랜치에는 포함하지 않았다. 자세한 내용은 [00-audit.md](./00-audit.md) 머리말과 §6.

## 사용자 결정 반영 (2026-10-05)

1. **보관이 기본:** 일반 메모는 영구 삭제 대신 보관한다. 보관 항목은 기본 화면에서 숨기고, 검색과 보관함에서 찾아 복원한다. 영구 삭제는 보관함 안에서 별도 확인을 거치는 예외 동작이다. → [contracts/archive.md](../contracts/archive.md), [wireframes §7-1](./wireframes.md), [flow §6](./flow.md)
2. **Google Calendar 연동(정정):** OAuth 동의 후 사용자가 **소유한 기본 캘린더**의 일정을 조회·생성·수정·삭제한다(scope `calendar.events.owned`). 생성·수정은 [저장]을 눌러야 실행되고, 삭제는 대상과 "되돌릴 수 없음"을 확인하는 대화상자를 거친다. 참석자 알림·초대는 별도 확인. 반복 일정은 이 일정만/이후 일정/전체 중 선택. 연결 전에는 `연결 전`·`샘플`로만 표시한다. 공유 캘린더 지원은 별도 제안. → [contracts/calendar.md](../contracts/calendar.md), [wireframes §2·§10](./wireframes.md), [flow §7](./flow.md)
3. **사이트는 생성형 AI API를 호출하지 않는다**(main D-016). "AI 요청"·"AI 핸드오프" 같은 새 AI 기능은 만들지 않는다. 기존 Gemini 실행 경로는 비활성화하고, 기존 AI 요청·Run·Review 기록은 **임의로 삭제하지 않고** 정리 방식을 정할 때까지 읽기 전용으로 보존한다. → [contracts/ai-records-preservation.md](../contracts/ai-records-preservation.md)
4. **외부 콘텐츠:** 매일 받는 외부 브리핑과 Lam 학습 자료는 사이트 밖에서 만들어진다. 사이트는 파일·내용·날짜·프로젝트별 기록 관리만 한다.

## 산출물

| 파일 | 내용 |
|---|---|
| [00-audit.md](./00-audit.md) | 기존 기능·데이터·API 감사, 발견 12건, 결정 상태 |
| [product-brief.md](./product-brief.md) | 사용자 문제, 목표, 원칙, 범위, 후속 TASK 순서, 승인 체크포인트 |
| [sitemap.md](./sitemap.md) | 새 페이지 구조, 화면별로 돕는 결정·대표 행동, 기존 데이터 매핑, URL 리다이렉트 |
| [flow.md](./flow.md) | Mermaid: 아침 브리핑, 프로젝트→학습→기록, 수집→분류, 오류 복구, 기존 AI 기록 보존, 보관·영구 삭제, Calendar 연결, 연결 상태 |
| [wireframes.md](./wireframes.md) | 화면별 정보 위계, 상호작용, loading·empty·error·stale·연결 전·샘플 상태 |
| [design-spec.md](./design-spec.md) | 색·타이포·간격·그리드·컴포넌트·반응형·접근성 기준 (대비 수치 계산값) |
| [mockups/](./mockups/) | 데스크톱·모바일 목업 12장 소스(`.dc.html`)와 배치(`canvas.json`) |
| [../contracts/](../contracts/) | Codex용 API·D1 계약 8개와 공통 규칙(AI 핸드오프 계약은 제거, 기존 AI 기록 보존 계약으로 대체) |

## 목업 보기

> **검증 상태: 미검증.** 사용자가 Claude Design 캔버스에서 직접 렌더링을 확인하기 전까지 목업은 검증 완료로 보지 않는다. 2026-10-05 수정에서 AI 핸드오프 메뉴·버튼·블록을 제거하고 Google Calendar 편집·확인 화면(CalendarEdit)을 추가했다. 캔버스(버전 8, 12장)와 이 폴더의 파일은 같은 내용이다.

목업은 Claude 디자인 캔버스로 만들었다(비공개 링크, 소유자만 열람 가능, 공유는 페이지의 Share 메뉴에서): https://claude.ai/artifact/Diyt7mj4HSDSkADe2YRgcj

`mockups/`의 파일은 같은 캔버스의 소스다. 각 `.dc.html`은 캔버스 런타임(`support.js`)을 전제로 하므로 브라우저에서 바로 열면 스타일만 보이고 일부 기능은 동작하지 않는다. 목업의 모든 항목명·날짜는 **샘플**이며 실제 메일·일정·파일 내용은 넣지 않았다.

| 아트보드 | 화면 |
|---|---|
| `Main` / `TodayMobile` | 오늘 (데스크톱 / 모바일) |
| `ProjectDesktop` / `ProjectMobile` | 프로젝트 상세 |
| `HistoryDesktop` / `HistoryMobile` | 기록 (보관함 진입 포함) |
| `LearnMobile` | 학습 |
| `ArchiveMobile` | 보관함, 영구 삭제 확인 |
| `Calendar` | Google Calendar 연결 상태(권한 범위·마지막 동기화·오류), 일정 화면(연결 전·샘플, 사이트 날짜와 Google 일정 구분) |
| `CalendarEdit` | 일정 편집·저장, 참석자 영향과 알림 확인, 반복 범위 선택, 삭제 확인, 동시 수정 충돌 |
| `States` | 빈·로딩·오류·오래됨·연결 전·저장 실패·충돌 상태 |
| `System` | 디자인 시스템 v2 |

## 리뷰 체크포인트

- [ ] 주 내비게이션 5개(오늘·일정·프로젝트·학습·기록)와 더보기 2개(수집함·연결·설정) 구성
- [ ] 프로젝트당 다음 단계 1개 원칙과 `project_steps` 데이터 모델
- [ ] 보관 기본·영구 삭제 예외 규칙(archive.md)
- [ ] Calendar 권한 범위(`calendar.events.owned`, 기본 캘린더만)와 저장·삭제·알림·반복 확인 UX(calendar.md)
- [ ] 라이트 기본 + 다크 지원 디자인 방향
- [ ] 후속 TASK 순서(product-brief §5)
