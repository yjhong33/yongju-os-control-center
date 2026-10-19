# Cloudflare 비공개 시험 환경 로컬 이식

- Status: In progress (2026-10-20 real-use provenance separation deployed; authenticated screen and post-change JSON file check await a fresh sign-in)
- Branch: codex/cf-google-trial
- 승인: 2026-10-16 사용자 로컬 이식 승인. 원격 계정/credential/리소스/commit/push/deploy는 제외.
- 설계 검토: Sites 동결399파일 해시 확인 후 독립 worktree로 복사. Workers+D1 재사용, Access RS256 issuer/aud/exp/owner 검증으로 인증만 교체. 모든 요청은 custom Worker guard 이후 처리; assets run_worker_first; preview와 다른 origin 거부. 로컬 모의 인증 없음.
- 범위: build/config/auth/시험 표시 및 관련 검증. 기존 schema/migration/업무 기능 보존. 새 임시 DB·합성값만 검증, 외부 transport 비활성.
- 완료조건: 인증 실패/위조/만료/다른owner/preview/static/API 우회 차단, 기존 migration 첫적용/재실행, 합성 project/weekly 저장·재조회, build, 관련 화면, 설정/성능 한계/무료 조건/배포 절차.
- 배포 Free CPU10ms는 로컬 wall time으로 증명 불가. 실제 Free 계정/Workers Access 동의/모바일 LTE 확인은 사용자 설정 및 후속 배포 승인 필요.

- 결과: docs/results/cf-private-trial.md. 관련 인증/Workers·D1·모바일 합성 저장·migration 첫 적용/재실행·build 검증. 실제 Access/원격 Free CPU/LTE는 미검증이며 원격 승인은 별도.

## 2026-10-19 승인된 보완 범위 — 본인 기록 내보내기

- 승인: 현재 trial D1 비공개 export, 로컬 격리 복원, 인증된 본인 기록만 내려받는 최소 UI/API 구현. 원격 D1 복원, 삭제, 새 유료 서비스/R2/예약 실행은 금지.
- 설계 검토: Cloudflare D1 Time Travel은 live read에서 현재 bookmark로 확인하고, 공식 Free 보존 정책은 7일로 구분한다. 현재 Worker version의 DB binding을 원격 metadata로 확인한다. Restore는 같은 remote DB를 덮어쓰므로 실행하지 않는다.
- 구현 계약: 다운로드는 기존 `getChatGPTUser()`의 서버 검증 userId만 사용하고 고정된 사용자 기록 테이블 allowlist에 `user_id = ?`를 적용한다. 프로젝트·주간·메모·자료·Lam·기존 읽기 전용 AI 기록과 관계/보관 필드를 포함한다. Calendar/Notion token·OAuth state·cache·weather cache·server settings·`user_id`는 내보내지 않는다. 합성/사용자 작성 provenance는 기존 schema에서 행별 구분되지 않으므로 이를 가정하지 않고 export metadata에 표시한다.
- Ready 조건 해소: 신규 export UI/API가 없음을 manifest-listed 앱 코드에서 확인했다. 이번 append-only source/UI/API/test 변경은 개인 D1 외부 형식을 바꾸지 않고 migration을 추가하지 않는다. 변경 범위 테스트와 build만 수행한다.
- 보존: export와 격리 복원본은 `.sites-runtime/private-backups/` 아래 mode 0600, 디렉터리 0700로 보관하고 `.sites-runtime/` gitignore 및 source manifest 제외를 확인한다.
- 완료: trial Worker에 `/api/account/export`를 인증된 Worker API로 연결하고 설정 링크를 file download로 처리하도록 보완했다. 익명 요청은 HTTP 401 JSON으로 차단됨을 확인했다. authenticated file save/open 검증은 브라우저에서 다운로드가 취소되어 대기.
- 2026-10-20 확인: 로그인 세션에서 다운로드 링크를 눌러 저장 대화상자까지 진행했으나 Chrome 다운로드 기록이 파일을 “조직에서 차단함”으로 판정했다. 파일 내용을 열거나 정책을 우회하지 않았다. 저장 파일이 없어 JSON 형식·항목 수·관계/보관 정보 검증은 미완료이며, 허용된 다운로드 경로가 제공되면 재개한다.

## 2026-10-20 사용자 승인 보완 — 실사용 기록과 확인된 시험 자료 분리

- 승인 범위: 동일한 비공개 시험 Worker/D1에서 출처가 입증된 합성 자료만 기본 홈·목록·검색·선택란에서 제외하고 별도 읽기 화면에 표시한다. 삭제나 관계/보관/업무 상태 변경은 금지한다. 신규 저장은 사용자 작성 출처로 표시한다. 안내와 빈 상태를 실사용 동선에 맞춘다.
- 설계 검토 Pass: 제목·날짜·상태·본문 문구만으로 과거 행의 출처를 추정하지 않는다. 기존 행은 증거가 없는 한 `unknown`으로 보존한다. 이미 확인된 시험 page link와 기록 ID/명시된 synthetic source marker만 additive provenance 표에 기록하며, 새 사용자 저장은 본인 범위에서 `user_authored`로 기록한다. 필터는 사용자 범위 쿼리에 적용하고 기존 관계 및 원장 행은 유지한다. 별도 test-data 화면은 읽기 전용이다.
- 준비조건: append-only migration은 빈/격리 DB에서 검증하고, 동일 D1의 비공개 export 및 격리 복구·관계 보존 확인 뒤에만 순차 적용한다. migration이 적용되어도 구 코드의 안전성에 영향이 없는지 확인한다.
- 완료 증거: 이번 변경의 저장소·검색·화면 관련 테스트, build, 필요한 D1 migration/보존 확인, 동일 시험 Worker 배포 후 로그인 브라우저 기본 흐름과 JSON export 확인을 결과 문서에 기록한다.

- 진행 결과: 0015/0016은 append-only로 적용했고 원격 migration 목록에서 pending 0을 확인했다. 승인된 테스트 프로젝트·자료 ID 및 그 자료에 연결된 Lam 기록만 표식하고, 사용자 데이터/관계/보관/업무 상태 행은 변경하지 않았다. 같은 Worker 최종 배포 `5c431930-78d2-4d91-a2b5-d5baaa18d688` 완료. Notion 직접 ID 연결 차단 회귀 포함 23/23, provenance 관련 39/39, build 통과. 배포 뒤 Chrome 세션이 만료되어 로그인 화면으로 이동했으므로 로그인 후 기본 화면·테스트 자료 보기·새 JSON 파일 검증은 미완료다. 근거는 `docs/results/remaining-user-features.md` 최신 절 참조.
