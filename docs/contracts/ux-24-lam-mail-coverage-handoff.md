# UX-24 LAM 학습 메일 누락 — frontend가 쓰는 계약과 Codex 인계

작성: Claude Code, 2026-10-26. 기준 소스 `origin/codex/mobile-deploy` `288799a`(Actions run 40294472535 배포 성공).
이 문서는 기존 계약을 바꾸지 않는다. frontend가 읽는 필드를 고정하고, backend 복구에 필요한 사항을 Codex에 넘긴다.

## 1. frontend가 읽는 기존 필드 (변경 없음)

| API | 필드 | 화면 표시 |
|---|---|---|
| `GET /api/lam-journal?projectId=` | `lessons[]`, `unlinked[]`, `entries[]` | 날짜별·주제별 목록, 상세, "Class date not linked" |
| 〃 | `coverage.lastImportedDay`, `days[].state` (`imported`/`not_in_ledger`), `throughDay`, `beyondRequestedRange`, `unclearCount` | "Latest saved: Day N (M/D)", "Not among saved materials (Day 1–throughDay): …", "Later Days saved: …", "N saved materials have no Day number" |
| `GET /api/gmail/status` | `state`, `lastSuccessAt`, `lastAttemptAt`, `syncFailure`, `syncInProgress`, `moreAvailable` | 배지(읽음 시각/실패/더 확인할 메일), "Gmail last read …", "Last check … failed: …" |
| `GET /api/gmail/bindings` | `bindings[].labelName`(=`Daily`/`Study`), `active`, `scheduledSync.{lastSuccessAt,imported,pending,failureCode,warningCode}` | "Daily label · daily import: last done …, N new · more queued · failed …", Daily/Study 미연결 안내 |
| `GET /api/library` | `items[].sourceService` | "· N from Gmail" (`/api/lam-journal` 행에는 `sourceService`가 없음) |
| `GET /api/library/:id` | `item.body`, `original.url` | 상세 본문·퀴즈·정답(접힘)·Gmail 원문 |

표시 원칙: `not_in_ledger`는 "저장 자료에 없음"으로만 쓰고 "메일 없음/누락 N건"으로 바꾸지 않는다. `connected`/최근 성공은 시각으로만 표시하고 "모두 반영됨"이라고 쓰지 않는다. 메일 수신·자료 저장·학습(기록)·답안은 각각 따로 표시한다.

## 2. Codex 인계 — backend 복구 (이 브랜치에서 하지 않음)

확인 시점(2026-10-26) 원격·로컬 브랜치와 worktree에 LAM 제목 형식·Daily 라벨 복구 커밋이 없다. 배포 소스 `288799a`에도 없다.

1. **제목 형식 인식**: 10/24 Day 29, 10/25 Day 30, 10/26 Day 31 메일이 저장되지 않은 원인(제목 형식). `lib/lam/lesson-parse.mjs` `SUBJECT`/`parseLessonTitle`, `lib/gmail` 파서. Codex 소유.
2. **Daily 라벨 누락**: 예약 수집은 활성 binding 중 `label_name IN ('Daily','Study')`만 읽는다(`lib/gmail/scheduled-learning.mjs`). Gmail 쪽 라벨이 빠진 메일은 수집되지 않는다. 화면은 binding 유무·예약 상태만 보여 줄 수 있다.
3. **재처리·원장 복구**: 기존 dedupe(`gmail:<messageId>`, `gmail-section:…`)와 사용자 답안·완료 기록을 보존하는 범위에서. frontend 변경 불필요 — 복구된 행은 위 필드로 자동 표시된다.
4. **coverage 범위**: `learningCoverage(lessons, throughDay=27)`가 27로 고정돼 Day 28 이후는 `beyondRequestedRange`에만 나오고 빈 Day를 판정하지 않는다. 화면은 "Day 1–{throughDay}"로 범위를 그대로 밝힌다. 원장 기준 범위(예: 확인된 최신 Day)를 정하면 frontend 수정 없이 반영된다. 새 판단 근거(예: Gmail에서 확인된 Day 목록)를 추가한다면 별도 필드로 제공해 주면 "Gmail에서 확인됨/저장 안 됨"을 구분해 표시할 수 있다(제안, 현재 미사용).
5. **선택**: `/api/lam-journal` lessons에 `sourceService`를 포함하면 frontend의 `/api/library` 대조가 불필요해진다(현재 동작에는 영향 없음).

## 3. 검증 경계

- 실제 API: 배포 사이트의 `/api/lam-journal`, `/api/gmail/status`, `/api/gmail/bindings`는 비로그인 401. 브라우저 확장 미연결로 사용자 세션 확인 불가 → **실데이터 대조 미수행**.
- 로컬: 빌드된 Worker + 격리 D1 + 합성 owner, 합성 행(학습자료·Gmail 연결·sync control·Daily cursor)을 D1에 직접 기록. Gmail 엔드포인트는 호출하지 않음(503 stub). 실제 Worker API 코드 경로로 응답.
