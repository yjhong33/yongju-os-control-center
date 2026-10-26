# Codex Result Report — UX-24 LAM 학습 메일 누락 (frontend)

## Outcome

- 상태: **Partial** — frontend 점검·최소 수정·로컬 검증 완료. backend 복구(제목 형식·Daily 라벨·재처리·원장)는 아직 없고 배포되지 않아 **Day 29–31 표시는 복구되지 않았다**.
- 한 줄 결과: LAM 학습 탭의 "Where lessons come from"이 초록 "Gmail connected" 대신 API의 저장 범위·마지막 읽음/실패·Daily/Study 예약 수집 상태를 그대로 보여 주고, 목록 위로 이동했다.
- 브랜치: `claude/UX-24-lam-mail-coverage` (worktree `../yongju-os-claude-ux24`), push 안 함
- 기준: `origin/codex/mobile-deploy` `288799a` = 배포 소스(GitHub Actions run 40294472535 success, 2026-10-26 08:45 UTC)
- 코드 커밋: `809ff54`
- TASK: `TASKS/2026-10-26-ux-24-lam-mail-coverage.md` · 계약/인계: `docs/contracts/ux-24-lam-mail-coverage-handoff.md`

## 점검 결과 (frontend ↔ API)

| 항목 | 결과 |
|---|---|
| 목록(날짜별·주제별) | API `lessons`+`unlinked` 전부 표시. 날짜 없는 자료는 날짜별 "Class date not linked"·주제별에 표시. **화면이 숨기는 자료 없음.** |
| 상세 | Day, 수업일, 메일 수신일, 학습 여부, 본문(표는 자체 가로 스크롤·목록은 • 줄), 퀴즈, 접힌 정답·해설, 자료 페이지·Gmail 원문 — 기존대로 정상 |
| 수신/저장/학습/답안 | 목록 "Mail received M/D · Not studied yet" vs "Studied M/D · quiz", 상세 My answer/Study log 분리 — 기존대로 정상 |
| 수집 상태 | **결함**: `state`만으로 초록 "Gmail connected". `coverage`·`syncFailure`·`lastAttemptAt`·`moreAvailable`·Daily/Study 예약 상태 미표시. 목록 맨 아래에 있어 묻힘 → 수정 |
| Gmail 수 | **결함**: `/api/lam-journal` 행에 `sourceService`가 없어 "from Gmail" 수가 항상 빠짐 → `/api/library`로 대조해 수정 |
| 프로젝트 필터 | 아침 다이어리 섹션은 LAM 모듈 프로젝트에 저장(`import-store.mjs` `linkedProject`)되어 프로젝트 필터로 숨지 않음 |

## 변경 파일

| 파일 | 변경 목적 |
|---|---|
| `app/components/v2/lam/lam-project.tsx` | `LessonSource` 재작성: coverage·status·bindings 사실만 표시, 상태 배지, 문제 시 펼침, 목록 위로 이동, Gmail 수 대조 |
| `app/components/v2/v2.css` | `.v2-lam-source-facts` 3줄 |
| `tests/ux24-lam-mail-coverage.browser.mjs` | 신규 검증 |
| `docs/evidence/ux-24-lam-mail/*.png` | 캡처 8장 |
| `docs/contracts/ux-24-lam-mail-coverage-handoff.md` | 읽는 필드·표시 원칙·Codex 인계 |
| `TASKS/2026-10-26-ux-24-lam-mail-coverage.md` | TASK·설계 검토 |

### 배지 규칙 (위에서부터 첫 일치)

Gmail status 읽기 실패 → `Gmail status unavailable` · `not_connected` → `Gmail not connected` · `error` → `Check Gmail connection` · `syncFailure` 또는 Daily/Study `scheduledSync.failureCode` → `Last check failed` · `authorized_read_pending` → `Gmail not read yet` · 활성 Daily/Study 없음 → `No Daily/Study label` · `moreAvailable` 또는 `pending` → `More mail to check` · `connected` → `Read recently` · 그 외(`cached`) → `Read earlier`. 실패·라벨 없음이면 패널이 펼쳐진다.

## 검증 결과

| 명령/확인 | 결과 | 증거 요약 |
|---|---|---|
| `pnpm validate:project` | Pass | 13 files |
| `pnpm build` | Pass | 최종 코드 |
| `node tests/ux24-lam-mail-coverage.browser.mjs` | Pass | **로컬·합성**(아래). API 응답 자체도 단언: coverage lastImportedDay 28, not_in_ledger [2,9], beyond [28], unclear 1, status syncFailure `gmail_timeout` |
| `tests/ux03-lam-polish.browser.mjs` | Pass | 날짜→상세→뒤로, 검색 유지, arrival≠study, markdown 표, 390/834/1440 light+dark |
| `node --test tests/*.test.mjs` | 532/532 | |
| eslint(변경 파일) · tsc(lam-project) | Pass | |
| `ux08-home-calendar-lam-settings`, `ux12-integration`, `ux18-home-cards-grants` | Fail — **기준선 동일** | 미변경 `288799a`에서 같은 줄 실패 확인(ux08:59 고정 날짜 "Overdue 10/24", ux12:51 pinch zoom — `b99fd5a` zoom 잠금, ux18:105 Light 시작 화면 색). 이번 변경과 무관 |

### 실제 API vs mock 구분

- **실제 배포 API**: 비로그인 `GET /api/lam-journal`, `/api/gmail/status`, `/api/gmail/bindings` → 401. Chrome 확장 미연결이라 사용자 로그인 세션으로 대조하지 못함. **실데이터(19건, Day 28, Day 29–31) 대조는 미수행.**
- **로컬**: 빌드된 Worker의 실제 API 코드 + 격리 D1 + 합성 owner. 합성 행(학습자료 Day 1–28 중 2·9 제외 + Day 없는 자료 1, 학습 기록 Day 27, Gmail 연결, sync control, Daily cursor)을 D1에 직접 기록. Gmail 엔드포인트는 503 stub(호출 결과를 증거로 쓰지 않음). 앱 자동 확인이 시드를 바꾸지 않도록 서버 backoff 시각을 시드에 넣음.

```bash
pnpm build
YONGJU_PLAYWRIGHT_PATH=<playwright/index.mjs> YONGJU_CHROMIUM_EXECUTABLE="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
  node tests/ux24-lam-mail-coverage.browser.mjs   # 포트 5431
```

## 화면 캡처 (`docs/evidence/ux-24-lam-mail/`)

- `source-failed-dark-390.png`, `source-failed-dark-1440.png`, `source-failed-light-390.png` — 마지막 확인 실패 + Daily 대기, 펼침
- `source-no-daily-label-390.png` — Daily/Study 라벨 없음
- `source-recent-390.png` — 최근 읽음(시각만, 완료 주장 없음)
- `detail-dark-390.png`, `detail-dark-1440.png`, `detail-light-390.png` — Day 28 긴 제목·목록·넓은 표·퀴즈·정답·Gmail 원문

## 완료조건 판정

- [x] 학습 목록·상세·날짜별/주제별·수집 상태를 API와 대조, 숨김 없음 확인
- [x] 복구된 학습이 날짜·Day·주제·본문·퀴즈·정답·출처와 함께 표시될 경로 확인(합성 Day 28)
- [x] 수신·저장·학습·답안 구분 유지, 수집 성공을 학습 완료로 표시하지 않음
- [x] 연결/최근 성공을 "모두 반영"으로 표시하지 않음, 누락·부분·실패·마지막 성공은 API 값만
- [x] 긴 제목·표 모바일/데스크톱, 기존 디자인·답안·메모·완료 상태 보존
- [x] 파서·수집·라벨·DB·자동화 미수정
- [ ] 실데이터 대조(로그인 필요)
- [ ] Day 29–31 실제 표시(backend 복구·배포 후)

## 가정

- 배포 소스 = `codex/mobile-deploy` 최신 push(배포 workflow 성공 기록 기준). 실제 Worker 버전 해시는 로그인 없이 확인하지 않음.
- `coverage.throughDay`(27) 범위를 화면에 그대로 밝힌다. 범위를 바꾸는 것은 backend 판단.

## 잔여 위험

- Day 29–31은 backend 복구 전까지 계속 보이지 않는다. 화면은 이제 "Latest saved: Day 28"과 수집 실패/라벨 상태를 보여 줄 뿐, Gmail에 무엇이 있는지는 판단하지 않는다.
- `throughDay` 27 고정이라 Day 28 이후의 빈 Day는 "저장 자료에 없음"으로 나오지 않는다(handoff §2.4).
- 실기기 확인 없음(헤드리스 Chrome 에뮬레이션).
- 롤백: `809ff54` revert.

## 외부 영향과 승인

- 외부 발송·공개·비용·삭제: 없음. 배포 사이트에는 비로그인 GET 3회(401)만.
- 비밀값: 사용·저장 없음(합성 키만).
- 필요한 승인: 배포 시. 이 브랜치는 push하지 않았다.

## 통합 방법 (Codex)

1. `git fetch` 불필요(같은 로컬 저장소). `git log 288799a..claude/UX-24-lam-mail-coverage`로 커밋 확인.
2. backend 복구 브랜치에 `809ff54`(코드)와 문서 커밋을 cherry-pick 또는 merge. 충돌 예상 파일: `lam-project.tsx`(LessonSource 블록만), `v2.css`(3줄 추가).
3. `pnpm build` 후 위 테스트와 `ux03-lam-polish` 실행. 복구된 실데이터에서 "Latest saved: Day 31", Daily 상태, Day 29–31 상세를 로그인 세션으로 확인.
4. 사용자 승인 후 `codex/mobile-deploy` 배포.
