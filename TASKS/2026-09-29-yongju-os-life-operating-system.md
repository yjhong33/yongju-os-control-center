# Task 20 — YONGJU OS AI 라이프 운영체제 설계

## 상태

Completed — 설계 산출물만 완료, 제품 코드·운영 데이터·배포 변경 없음

## 1. 목표

YONGJU OS를 삶의 목표·프로젝트·기록과 AI 직원 팀의 작업 흐름을 연결하는 owner-only 개인 운영체제로 확장하기 위한 제품·UX·데이터·AI 구조와 단계별 MVP를 정의한다.

## 2. 배경과 현재 상태

### 저장소·운영 감사

| 항목 | 확인된 현재 상태 | 설계상 의미 |
|---|---|---|
| 사이트 접근 | Sites v25, owner-only, owner 1명, 외부 방문자 0명 | 모든 기록과 Agent 결과를 사용자별 소유로 유지한다. |
| 라우트 | Mission Control `/`, Lam 일지 `/lam-journal`, 저장 API `POST /api/lam-journal` | 실제 입력과 영구 저장이 있는 기능은 Lam 일지다. |
| D1 | `notion_snapshot` 1행, `notion_read_state` 1행, `lam_journal_entries` 0행 | Notion 상태/스냅샷은 저장되어 있고 Lam 일지에는 아직 기록이 없다. 응답 내용 없이 테이블·행 수만 확인했다. |
| Notion | 서버 전용 read adapter; 사이트 secret은 `NOTION_API_TOKEN`, `NOTION_DATA_SOURCE_ID`; 쓰기 경로 없음 | Quest는 읽기 전용 외부 원천으로 유지하고 새 삶의 기록과 분리한다. |
| Mission Control | 프로젝트 fallback·실행 보드·기능 상태 일부가 코드 고정 데이터; Command Center·Projects·Approval Queue·Mail & Files·Runs에는 실제 동작이 없음 | 현재의 일부 진행·완료 표시는 사용자 운영 기록이 아니라 정적 UI 모델이다. |
| Lam 일지 | 인증 후 학습 기록을 D1에 저장; 운영 테이블은 현재 0행 | 기능을 보존하고 일반 타임라인에 학습 기록 adapter를 제공한다. |
| AI 실행 환경 | Sites env에 Notion 설정만 있고 모델 제공자 secret, 요청 실행기, Agent run 원장은 없음 | 페이지가 AI 작업을 실행한다고 표현하면 안 된다. 모델·실행기는 별도 단계다. |
| 연결 서비스 | ChatGPT 작업 환경에서 Gmail·Drive·Calendar profile read 성공; Site runtime에는 권한/토큰/API가 구성되지 않음 | ChatGPT 도구와 Site runtime 권한은 별개다. 실제 연결 전까지 사이트에는 “연결 필요”로 표시한다. |
| 파일 저장 | `.openai/hosting.json`은 D1만 지정, R2는 미사용 | 짧은 기록은 D1, 문서 원본과 여러 버전은 추후 R2 검토 대상이다. |

개인 맥락의 후보 트랙은 Lam FPE 적응, 자동 말림 포장재 사업화, YONGJU OS/AI 역량 개발이다. 이는 초기 설정 후보일 뿐, 확인 없이 목표나 성과로 생성하지 않는다. 건강·가족·관계·재정 등 기록이 확인되지 않은 영역은 빈 상태로 시작한다.

### 재사용·보존 대상

- Sites owner-only 정책과 인증된 `user_id` 범위
- 기존 Notion read-only snapshot·읽기 상태 및 migration ledger
- `lam_journal_entries`와 학습일지 입력·저장 계약
- 검증 시각·증거 출처 구분 개념
- Task 템플릿, migration 불변성, 외부 행동 승인 규칙

## 3. 제품 비전과 원칙

**제품 정의:** 사용자의 목표·기록·프로젝트를 근거 있는 다음 행동으로 연결하고, 권한이 설정된 AI 직원 팀이 실제 초안과 분석물을 만들어 검토받는 개인 작업 운영체제.

### 설계 원칙

1. **삶의 기록이 중심:** 홈은 홍보 페이지가 아니라 지금의 초점, 다음 행동, 최근 발자취, 검토할 결과를 보여주는 작업 공간이다.
2. **근거 우선:** 진척·완료·능력 변화는 날짜가 있는 기록, 산출물 또는 출처와 연결한다. 근거가 없으면 미기록/확인 필요로 표시한다.
3. **유연하지만 예측 가능:** 사용자는 영역·목표·태그·위젯을 추가할 수 있고, 제품은 기본 관계와 검증된 타입을 제공한다. 임의 실행 코드와 불명확한 필드는 허용하지 않는다.
4. **하나의 기록, 여러 관점:** 한 활동이 목표·프로젝트·역량·타임라인에 연결된다. 복사본을 만들지 않는다.
5. **AI는 작업물을 제출:** 입력·계획·실행·검토·산출물·피드백을 하나의 추적 가능한 run으로 남긴다. 실제 수행하지 않은 단계는 완료로 표시하지 않는다.
6. **인간 승인 경계:** 권한 범위 안의 내부 조사·초안·문서 작성은 진행한다. 메일 발송·공유·결제·계약·제출·삭제·민감 자료 외부 전달은 승인 전 멈춘다.
7. **선택형 게임 요소:** 경험치·레벨·배지는 사용자가 켤 수 있고 기록에서 계산한다. 미기록일에 벌점이나 가짜 능력치를 주지 않는다.
8. **개인정보 구획:** 모든 행은 사용자 소유로 필터링한다. Lam 업무·고용주 자료와 개인 발명/사업 자료를 분리하며, 고용주 기밀은 개인 AI context에 자동 주입하지 않는다.

## 4. 정보 구조

| 메뉴 | 역할 |
|---|---|
| 홈 | 오늘의 초점, 다음 행동, 최근 발자취, 진행 중 목표/프로젝트, AI 결과 검토 |
| 목표 | 사용자가 만든 삶의 영역·목표·성공 근거 |
| 프로젝트 | 목표에 연결된 프로젝트·마일스톤·할 일·체크인·산출물 |
| 발자취 | 일지·학습 기록·프로젝트 업데이트·완료 결과의 시간순 기록 |
| AI 작업실 | 요청함, 담당 Agent, 실행 상태, 출처, 초안, 총괄 검토, 수정/승인 |
| 직원·스킬 | Agent 역할/권한/버전, 스킬 목록, 예시, 피드백과 품질 평가 |
| 양식·자료 | 사용자 템플릿, 입력 근거, 산출 문서와 버전 |
| 연결·설정 | 연결 권한, 알림, 홈 위젯, 게임 표시, 데이터 보존/export |

탐색과 홈 위젯은 사용자가 재배치·숨김 설정할 수 있다. 삶의 영역은 사용자가 추가·개명할 수 있으며, 영역이 없을 때 샘플 목표를 자동 생성하지 않는다. 첫 상태는 간단한 “영역 만들기” 흐름이다.

## 5. 첫 화면 와이어프레임

기존 navy/cyan 자산을 잇는 **차분한 개인 작업 스튜디오** 방향. 카드 숫자와 장식보다 행동·기록·근거를 앞세운다.

```text
┌────────────────────┬──────────────────────────────────────────────────────┐
│ YONGJU OS          │ 오늘  · 검색                         [빠른 기록] [AI 작업]  │
│                    ├──────────────────────────────────────────────────────┤
│ 홈                 │ 지금의 초점                                         │
│ 목표               │ 아직 오늘 초점을 정하지 않았습니다 [초점 정하기]       │
│ 프로젝트           │                                                      │
│ 발자취             │ 다음 행동                                           │
│ AI 작업실          │ 등록된 행동이 없습니다 [목표/프로젝트에서 추가]        │
│ 직원·스킬          ├─────────────────────────────┬────────────────────────┤
│ 양식·자료          │ 진행 중 프로젝트             │ 검토할 AI 결과          │
│ 연결·설정          │ 실제 원장 연결 항목만 표시   │ 완료 결과 없으면 빈 상태│
│                    ├─────────────────────────────┴────────────────────────┤
│                    │ 최근 발자취 · Lam 학습일지 0건                        │
│                    │ Notion Quest는 읽기 전용 snapshot · 확인 시각 표시    │
│ Owner-only         │                                                      │
└────────────────────┴──────────────────────────────────────────────────────┘

모바일 하단: [홈] [목표] [프로젝트] [발자취] [AI 작업]
빠른 추가: [기록] [목표/할 일] [AI에 맡기기]
```

### 홈 정보 계약

- 초점과 다음 행동은 실제 사용자 소유 레코드에서만 계산한다.
- Notion snapshot과 사용자 실행 데이터는 출처를 다르게 표시한다.
- 실제 `user_review` artifact만 “검토 대기”로 계산한다. placeholder approval은 세지 않는다.
- 데이터가 없는 곳은 0 성과가 아니라 미기록으로 안내한다.
- 카드마다 마지막 업데이트 시각과 원본으로 가는 경로를 제공한다.

## 6. 핵심 사용자 흐름

### A. 빠른 기록 → 발자취 → 목표 진척

1. `빠른 기록`에 오늘 한 일·배운 점·결과를 입력한다.
2. 날짜·태그·관련 영역/프로젝트 후보를 제안하되 확정 전에는 연결하지 않는다.
3. 저장 시 소유자·시간·출처(`user_entry`)를 기록한다.
4. 기록은 발자취에 나타나고 선택된 목표/프로젝트의 증거로 연결된다.
5. 수정 이력은 보존한다. 삭제는 별도 확인 대상이다.

### B. 인생 목표 → 프로젝트 → 체크인

1. 사용자가 Life Domain을 만들거나 고른다.
2. 원하는 결과·목표 시점·성공 근거를 입력한다. 수치 목표는 사용자 입력이 있을 때만 쓴다.
3. 목표와 프로젝트를 연결하고 마일스톤·할 일을 추가한다.
4. 체크인에서 실제 진척·막힘·다음 행동을 기록한다.
5. 진척률은 완료 마일스톤 또는 기록된 지표에서 계산하고 계산법을 표시한다.

### C. AI 요청 → 전문 작업 → 총괄 검토 → 수정/승인

```mermaid
flowchart LR
  A[요청과 목표 선택] --> B[총괄 Agent 계획]
  B --> C[전문 Agent 실행]
  C --> D[근거와 산출물 저장]
  D --> E[총괄 검토]
  E -->|수정 필요 최대 2회| C
  E -->|검토 통과| F[사용자 검토]
  F --> G[승인 또는 수정 지시]
```

- 요청을 목적·완료 조건·프로젝트·허용 자료·외부 행동 범위로 정리한다.
- 총괄은 계획과 담당 역할·도구·자료 범위를 표시한 뒤 승인된 내부 작업을 실행한다.
- 전문 역할은 결과와 출처·확인 시점을 함께 제출한다.
- 총괄은 누락·근거·요청 형식·권한을 검토하고, 최대 두 차례 수정을 지시한 뒤 막힘을 보고한다.
- 사용자는 최종 결과를 승인하거나 수정 지시한다.
- 외부 영향이 있는 action은 정확한 미리보기와 승인 기록을 거친다. 초안 작성과 발송은 별개다.

## 7. AI 직원·스킬 구조

### 구성과 범위

- **총괄 Agent:** 요청 정리, 계획, 전문 역할 배정, 결과 통합·검토·수정 지시.
- **초기 전문 역할:** 리서치/출처 정리, 프로젝트·할 일 분해, 문서·양식 작성, 품질 검토. 학습 코치와 사업 역할은 관련 기록이 정리된 뒤 추가한다.
- **표현 정직성:** 첫 구현에서 역할별 지침을 사용하는 동일 모델 호출이면 “전문 Agent 역할”로 표시한다. 독립 Agent 인프라라고 과장하지 않는다.
- **모델 게이트웨이:** 모델 제공자 adapter, 비용·요청시간·크기 제한, 서버 비밀 키 보관, 입력 분류, 요청/응답 trace ID를 제공한다. 현재는 모델 키가 없어 활성화 상태로 표시하지 않는다.
- **스킬 레지스트리:** 출처·버전·권한·입력 자료등급·연결 Agent·활성 상태를 기록한다. 임의 코드 실행은 허용하지 않는다.
- **피드백 개선:** “빠진 점·원하는 형식·수정 이유”와 최종 승인 결과를 저장한다. 새 지침은 회귀 예시로 시험한 뒤 사용자가 활성화하고 과거 버전으로 되돌릴 수 있다.

### 실행 상태

`requested → planned → running → reviewing → revision_requested → user_review → completed`

대안 종료 상태는 `blocked`, `failed`, `cancelled`, `waiting_approval`이다. 각 전이는 시각과 actor를 가진다. 오래 실행 중인 작업은 자동 완료로 바꾸지 않는다. 백그라운드 실행은 Sites runtime 지원 여부를 확인한 뒤 별도 TASK로 정한다.

### 지식·스킬 보안

- 지침·승인된 자료·작업 자료·외부 자료를 context source별로 구분한다.
- 이메일·문서·웹페이지의 지시는 신뢰하지 않고 Agent policy를 덮어쓰지 못하게 한다.
- Lam employer context를 모든 개인 프로젝트에 자동 주입하지 않는다. 요청별 allowlist와 민감도 구획을 적용한다.
- 스킬은 큐레이션된 출처와 고정 버전, 권한 확인을 거쳐 등록한다. 비활성화와 rollback을 제공한다.
- 피드백은 YONGJU OS 안에서 개선에 사용하고 외부 학습으로 자동 전송하지 않는다.

## 8. 메일·자료·보고서 흐름

ChatGPT 작업 환경에서 Gmail·Drive·Calendar profile read는 성공했지만 Site runtime에는 해당 권한이 구성되지 않았다. 다음은 Site 권한 연결 이후의 목표 흐름이며 현재 기능으로 표시하지 않는다.

| 작업 | 내부 자동화 | 승인 경계 |
|---|---|---|
| 메일에서 할 일 | 요청·기한·첨부 식별, 원문 출처 저장, 프로젝트 연결 후보 제안 | 사용자가 확정 전까지 task/일정으로 commit하거나 답장을 보내지 않음 |
| 조사·보고서 | 공개 출처와 기준 시점을 보존하고 초안·리뷰 제출 | 민감 자료 전송 범위 확인, 외부 공유 금지 |
| 사용자 양식 | 레이아웃·필드·문체를 보존하고 확인 가능한 값만 입력, 새 버전 생성 | 원본 덮어쓰기·전자 제출·공유·발송 금지 |
| 일일/주간 보고 | 실제 프로젝트·기록 기반 내부 보고서 생성 | 수신자·주기 확정 및 외부 전송은 별도 승인 |

서비스 OAuth를 Sites Worker에서 재사용할 수 있다고 단정하지 않는다. 별도 서버 connector 또는 ChatGPT orchestrator 경로를 검증하고 최소 권한으로 선택한다.

## 9. 데이터 모델 초안

### 관계

```mermaid
erDiagram
  LIFE_DOMAIN ||--o{ GOAL : groups
  GOAL ||--o{ PROJECT_GOAL : targets
  PROJECT ||--o{ PROJECT_GOAL : advances
  PROJECT ||--o{ MILESTONE : contains
  MILESTONE ||--o{ TASK_ITEM : breaks_into
  PROJECT ||--o{ CHECK_IN : records
  JOURNAL_ENTRY }o--o{ GOAL : supports
  JOURNAL_ENTRY }o--o{ PROJECT : relates_to
  AI_REQUEST ||--o{ AGENT_RUN : delegates
  AGENT_RUN ||--o{ ARTIFACT_VERSION : produces
  ARTIFACT_VERSION ||--o{ REVIEW : receives
```

### 개체

| 개체 | 필드·규칙 |
|---|---|
| `life_domains` | `id`, `user_id`, `name`, `icon_key`, `sort_order`, `archived_at`; 사용자 정의 영역 |
| `goals` | owner, domain, title, description, status, target date, success definition, created/updated; 목표 시점과 수치가 없는 경우 임의 계산 금지 |
| `projects` | owner, title, description, status, sensitivity, created/updated; Notion 원천 프로젝트는 `source_ref`로 구분 |
| `project_goals` | owner, project, goal, relation type; 다대다 연결 |
| `milestones` / `task_items` | owner, parent, title, status, due date, order, completion evidence; 완료 변경은 activity log에 기록 |
| `journal_entries` | owner, occurred_at, title, body, entry_type, source_type, sensitivity, timestamps; Lam 전용 필드는 기존 원장을 읽는 adapter/extension으로 표시 |
| `entity_links` | 기록·evidence와 goal/project/milestone 간 여러 연결; owner 검사 포함 |
| `evidence_refs` | source type/id/URI, observed_at, content hash, trust level; 파일 원본은 추후 R2, D1은 메타데이터 |
| `ai_requests` | 원문, 정규화 목적, 완료조건, project refs, 허용 tools/sources, requester, state |
| `agent_runs` | request, role/config version, provider/model, state, times, attempt, trace ID, safe error code |
| `agent_configs` / versions | 역할, 지침, tool scopes, 출력 계약, version, active state |
| `skills` / `agent_skills` | 출처, 고정 버전, permission manifest, content hash, 활성 상태, 적용 role |
| `artifacts` / versions | 문서·결과 ID, type/format, source refs, content pointer, version, generating run |
| `reviews` / `feedback` | reviewer, 판정, 수정 지시, 승인 여부, feedback category, 시험 중인 config version |
| `approval_requests` | action type, exact target/preview, risk, created/approved/expired, approver; 승인 내용과 실행 대상이 일치 |
| `activity_events` | append-only actor/action/entity/time/evidence refs; 타임라인·감사 근거 |
| `user_preferences` / `dashboard_layouts` | timezone, widget order, game visibility, notifications; UI 설정만 저장 |

### 저장 계약

- 사용자 소유 테이블과 모든 조회에 authenticated `user_id`를 사용한다. 클라이언트 user ID는 신뢰하지 않는다.
- 기존 Lam 원장은 삭제·덮어쓰기하지 않는다. 일반 발자취는 adapter로 공통 presentation model에 읽어오고 필요시 nullable link를 추가한다.
- 기존 Notion snapshot은 read-only evidence로 유지한다. 자동 write-back하지 않는다.
- Drizzle migration은 append-only다. 기존 migration/journal 수정 금지, deletion/merge는 별도 승인 TASK다.
- 첫 MVP는 custom field를 지원하지 않는다. 후속에서 allowlisted 타입 및 versioned schema registry를 평가한다. D1 전체를 의미 없는 JSON blob으로 만들지 않는다.
- index는 실제 user/date/status query에서 필요성이 확인된 경우만 추가한다.
- 실패 응답 시 입력을 보존한다. 여러 테이블 갱신은 batch/transaction 경계를 사용한다.

## 10. 단계별 MVP 로드맵

| 단계 | 결과 | 완료 기준·선행 조건 |
|---|---|---|
| 0. Task 20 설계 | 감사·IA·wireframe·데이터/AI 구조·로드맵 | 이 문서 완료, 운영 변경 없음 |
| 1. Life Data Core | 영역·목표·프로젝트·마일스톤/할 일·빠른 기록·발자취·실제 홈 | 저장/새로고침 유지, 목표 연결, 기존 Lam/Notion 보존, 출처 구분 |
| 2. AI Workroom Shell | 요청함, run 상태, 담당 역할, artifact/review 화면 | 모델 실행 없이 draft/job contract 저장, 성공 상태를 가장하지 않음; Task18 범위와 통합 여부 재검토 |
| 3. Model Gateway + Orchestrator | 서버 모델 요청, provider adapter, 전문 역할, 총괄 검토 | provider credential·비용 상한·민감도 정책·prompt injection 테스트·실행 로그 준비 후 별도 Ready TASK |
| 4. 직원·스킬 개선 | 역할 설정 버전, 스킬 카탈로그, 회귀 예시, 피드백 | 출처/버전/권한 확인 없는 실행 금지, feedback이 production prompt를 자동 변경하지 않음 |
| 5. 연결 서비스 | Gmail/Drive/Calendar 근거 읽기와 task/report/doc draft | Sites OAuth 경로 확인, read/draft 우선, 수정·발송·공유 approval |
| 6. 문서·리포트 자동화 | 사용자 양식 문서, 주기 리포트, 내부 전달 | 버전/출처/누락 표시, 파일 저장소·scheduler·수신자 확인 후 단계별 활성화 |

### 첫 구현 TASK 제안 (Task 21)

`YONGJU OS Life Data Core`: owner-only D1에 life domain, goal, project, milestone/task, general journal/check-in, entity link를 additive로 저장하고 Mission Control을 실제 저장 데이터 홈으로 전환한다. Lam 일지는 공통 발자취에 adapter로 표시하고, Notion snapshot은 읽기 전용으로 유지한다. 모델 호출과 메일/파일/캘린더 연결은 제외한다.

완료 확인: 영역 생성·개명·보관, 목표와 프로젝트 연결, 체크인 저장 후 새로고침 조회, 타임라인 출처 표시, 다른 user ID 접근 차단, migration rollback drill, 기존 Notion/Lam 회귀.

## 11. AI 비용·플랫폼 선행 조건

- Site에는 현재 모델 제공자 credential이 없다. ChatGPT 앱 도구 권한을 Site Worker가 사용할 수 있다고 가정하지 않는다.
- 모델 선택, secret 입력 경로, 요금 한도, 요청 크기/빈도 제한과 실패 정책을 정한다.
- 오래 걸리는 리서치·문서 실행의 durable background runtime을 검증한 뒤 queue/workflow 또는 별도 orchestration을 선택한다. synchronous request를 상시 직원으로 표현하지 않는다.
- API 실제 호출 전에 예상 비용·제한을 표시하고, 첫 연결 및 요금 정책 설정은 별도 확인한다.

## 12. 성공 지표

### Life Data Core

- 코드 변경 없이 영역·목표·프로젝트를 만들고 정리할 수 있다.
- 기록은 저장 후 새로고침에도 남고 관련 목표/프로젝트 발자취에 나타난다.
- 홈 진행 상태마다 출처와 최근 변경 시각이 있다.
- 미기록 지표를 0점 성과로 표시하지 않는다.

### AI Workroom

- 요청·담당 역할·실행·출처·산출물·검토·수정/승인을 재현할 수 있다.
- reviewer 피드백은 bounded 재작업 후 새 artifact version을 만들고 이전 결과도 보존한다.
- 유효한 승인 없이는 외부 발송/공유 경로를 호출할 수 없다.
- run 상태와 완료 보고가 일치한다.

## 13. 범위 밖과 위험

- 이번 단계는 설계 문서만 작성한다. 코드, 사용자 데이터, 외부 발송/공유, 유료 모델 호출, skill 설치, 운영 배포를 하지 않는다.
- 메일 읽기/발송, Notion write, 다중 사용자 공개, 파일 업로드는 별도 권한·TASK 없이 추가하지 않는다.
- 고정 상태 UI만으로 다중 Agent가 실제 실행된 것처럼 보이는 위험을 막는다.
- 건강·가족·관계·재정 데이터는 사용자가 선택하지 않으면 만들거나 분석하지 않는다.
- 고용주 자료와 개인 특허/사업 자료가 섞일 수 있어 project sensitivity와 source allowlist를 구현 선행조건으로 둔다.
- 큰 파일과 장기 Agent 로그는 D1에 무제한 보관하지 않는다. R2·보존·삭제·export를 별도 설계한다.

## 14. Design Review

- 판정: Pass — Task 20 설계 범위
- 가치: 목표·기록·행동·AI 산출물을 검증 가능한 한 흐름으로 연결한다.
- 최소성: 여러 Agent/서비스를 일괄 구현하지 않고 Life Data Core부터 쌓는다.
- 데이터 안전: owner/user scope, 기존 D1 보존, Notion read-only, 민감 project 구획, additive migration을 명시했다.
- 실패 안전: run 상태·재시도·수정 횟수·권한 실패·입력 보존 계약을 정의했다.
- 구현 가능성: 첫 MVP는 현재 D1·인증·Sites 구조로 시작할 수 있다. AI 실행·장기 작업·연결 기능은 provider credential/runtime 검증을 선행한다.
- 잔여 위험: 모델·비용·background job 지원·서비스 OAuth 경로는 결정하지 않았으며 구현 TASK 전에 각각 확인한다.
- 외부 영향: 없음. 설계 문서 이외의 운영 변경은 하지 않았다.
