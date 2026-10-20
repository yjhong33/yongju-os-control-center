# UX-08 backend·통합·배포 원장

## 기준과 승인

- 사용자 2026-10-21 요청: Claude frontend/디자인, Codex backend·데이터·계약·최종 통합·동일 비공개 Worker 배포. 수동 본인 Calendar 생성 활성화와 필요한 additive migration 포함. main·Sites·새 자원·비용·공개·영구 삭제·자동 외부 쓰기 제외.
- `origin/codex/mobile-deploy`: `7c2d7170561105dedf1c82c9b4baf2364425f154`.
- 기존 Actions `39480776829` success. 실제 Cloudflare deployments list에서도 100% version `fd85e9ab-86d2-47b9-982a-23a6fac3b2d9`, deployment `8058db8a-a56c-49aa-b5a5-d66b9fc466d3`를 확인했다.
- Codex: `codex/ux-08-backend` / `.sites-runtime/ux-08-backend`. Claude 작업: `claude/UX-08-home-calendar-lam-settings` / `yongju-os-claude-ux08`. Claude 미커밋 화면은 수정하지 않았다.
- 기존 승인 최소화 규칙을 실제 통합 worktree의 AGENTS.md 및 docs/AUTONOMOUS_WORKFLOW.md에 반영했다.

## backend 구현

- Lam 정적 메일 조사에 고정 source ID, server revision, 본인+Lam project 범위의 확인/취소·시각·CAS 저장. 변경된 중요한 source 필드는 needsReview. 날짜 certainty·업무 완료·원문·메일·학습 원장과 분리한다.
- `/api/lam-onboarding` GET, `/:sourceId` PUT, Worker 및 framework 경로. 새 테이블 하나를 append하는 `0022_ux_08_lam_reviews.sql`.
- Calendar는 명시적인 `intent:manual_create`만 합성 제목 제한을 벗어난다. 기존 owned primary·op/event ID·generation·불명 재조회·캐시를 재사용하고 Notion mode는 바꾸지 않는다. 계정 대조용 userinfo.email OAuth와 Google verified email 확인을 추가했다. legacy scope 읽기는 유지하고 일반 생성은 재동의 전 막는다.
- Google sync의 정상 empty items 생략과 RFC3339 offset 검증 보완. 실제 사용자 일정은 테스트로 만들지 않았다.
- Gmail lesson ID·detail href·topic 추가, message ID 중복 제거 원장 유지. 사용자 export에 확인 원장을 포함한다.

## 검증과 현재 상태

- backend 영향 테스트: Lam review·Calendar·legacy trial guards 29개 통과.
- 실제 독립 SQLite backup/restore에 0022 적용 후 기존 프로젝트 날짜/pin/module·메모·학습·수업·insight 관계 및 전체 기존 테이블 행 동일성, integrity/FK 검사 통과.
- 기존 Gmail workspace·개인 export·migration metadata 영향 검사 통과. 최종 통합 전체 검사·build·브라우저 검증은 Claude 최종 commit 이후 수행한다.
- 실제 사이트 Chrome 로그인 세션 유지 확인. Calendar 연결·Study/Daily와 Lam 학습 연결·기존 Notion 연결이 UI에 표시됨을 확인했다. 사이트 세션을 종료하지 않았다.
- 로컬 Cloudflare OAuth는 Worker 배포 metadata 조회에는 성공했으나 D1 export에서 API authentication error 10000. 원격 migration은 미적용. 기존 최소 scope의 재인증 화면을 준비하고 사용자 직접 인증을 요청했다. 관리형 제한/거절을 우회하지 않는다.

## 배포 및 실제 외부 검증

아직 이번 소스는 배포하지 않았다. Claude 최종 커밋, 원격 백업/복원·migration 및 최종 검사 후 commit·Actions·Worker version·실제 검증 결과를 기록한다. 기존 주소는 https://yongju-os-private-trial.yongju5138.workers.dev/ 이다. 로컬 mock의 성공은 실제 Google 생성 검증이 아니다.

## Additive migration 검토

0022는 FK가 있는 새 확인 테이블만 생성한다. 기존 migration 파일은 수정하지 않았다. 로컬 격리 복원·행 동일성 검토 뒤 `mobile-deploy-migrations.json`에 이 승인된 파일의 hash만 추가했다. 이는 원격 적용 완료가 아니다. 기존 Actions의 실제 d1_migrations 이름 일치 검사는 그대로 유지하며 pending이면 배포를 차단한다. rollback은 이전 Worker version 복귀이며 additive 확인 테이블과 저장된 확인 기록은 보존한다(테이블 DROP 또는 기존 업무 행 삭제 없음).

### 인증 조사 보충

기존 Chrome Cloudflare 로그인으로 정확한 trial D1의 대시보드·schema 목록·콘솔에 접근할 수 있음을 확인했다. 데이터 행은 열지 않았고 SQL·설정 변경도 하지 않았다. 대시보드에서 전체 DB SQL export 경로는 제공되지 않아 백업 없이 migration을 실행하지 않았다. CLI 재인증의 단기 callback 대기는 사용자 동의 전 timeout됐으며, 기존 사이트/Cloudflare 로그인 세션을 종료하지 않았다. 사용자가 인증을 진행할 때 기존 최소 scope로 CLI callback을 다시 시작해야 한다. 인증 거절·관리형 제한의 우회가 아니며 새 권한이나 자원을 만들지 않는다.

재인증 명령(비밀값 입력/채팅 전송 불필요): `pnpm exec wrangler login --scopes user:read account:read workers_scripts:write d1:write`. 계정/Worker/D1은 기존 대상 그대로다. 인증 복구 후 준비된 백업→격리 복원→기존 행 비교→0022 적용→기존 CI migration history 검사를 진행한다.

## 통합 및 D1 인증 복구 (2026-10-21)

- Claude 최종 커밋 `65fc5b7`을 직접 확인하고 clean worktree·인계 문서·검증 결과를 검토한 뒤 merge `21555b5`로 통합했다. 미커밋 폴더와 이전 Sites/main은 수정하지 않았다.
- 기존 Cloudflare refresh grant를 공식 Wrangler token endpoint에서 **같거나 좁은 scope**로 갱신해 인증 오류를 복구했다. 새 권한/새 로그인/동의 우회가 없고 사용자 로그인 세션을 종료하지 않았다. 앞선 Cloudflare 재로그인 요청은 더 이상 필요 없다. 비밀값을 출력하거나 Git에 넣지 않았다.
- 현재 trial D1 baseline22 확인 후 새 private SQL export **510,813 bytes**, SHA-256 `64b12e142b458ff6be80c725c2fe530ebf39fc4a05fd1d7a861b3f8169271a27`. 권한 제한 임시 디렉터리에 보존했다.
- 실제 export를 독립 SQLite로 복원한 뒤 0022 적용 전후 **기존59개 table/387행 동일성**과 integrity/FK 검사 통과. 새 테이블 하나만 생성하는 0022를 기존 trial D1에 적용했고 실제 migration 이력 **23개** 확인. 기존 업무 행·원문·메일·첨부·학습·메모·Notion/Calendar 관계를 바꾸는 SQL은 없다.
- 통합 연결 보완: 연결됨 상태에서도 필요한 Calendar 재동의 링크 제공(기존 연결 해제/로그아웃 불필요), create-only 설명·제목 길이 계약 일치, 원문 certainty가 바뀐 항목의 재확인·취소 경로, 출처/중첩 단계의 강제 줄바꿈 보호. 기존 frontend 설계를 재작성하지 않았다.
- Claude 브라우저 검사의 기존 route404 가정은 실제 D1 확인 저장·새로고침·취소 검사로 바꿨다. 의도적인 별도 UI mock과 실제 API 검사를 구분한다. 최종 통합 전체 검사·빌드/브라우저 결과와 배포 정보는 다음에 기록한다.

## 최종 통합 검증

- `pnpm build`, `tsc --noEmit`, 문서 검증, lint(오류0·기존경고31), `git diff --check` 통과. client bundle에서 서버 credential 변수 이름 비노출 확인.
- 전체 unit/Worker 검사 418개 실행: 416개 통과, 두 기존 fixture의 migration 기대값22/고정 목록을 승인된23/0022 append로 갱신했다. 해당 두 파일 재검사 **10/10 통과**, 나머지 통과 증거 재사용. CI의 최종 전체 검사는 그대로 실행한다.
- `ux08-home-calendar-lam-settings.browser.mjs` 통과: 390/834/1440 라이트/다크, 화면·pin 순서·날짜/학습 원장·수업 상세/back·메모·설정 탭/hash/직접 링크. Lam 확인은 이번 통합에서 **실제 앱 API+격리 D1 저장/새로고침/취소**로 검사했다. 추가 UI mock phase는 별도다.
- 신규 `ux08-backend-flows.browser.mjs` 통과: 실제 빌드 Worker·인증·API·격리 D1에서 홈과 Calendar의 공통 수동 생성/재조회/목록 반영, Lam 확인·취소·reload·source revision 재확인(날짜 certainty 보존), 사용자 프로젝트 날짜/pin 보존, 연결 상태의 재동의 직접 링크, 비인증401·브라우저 오류0. **Google 요청 wire만 합성 응답**이며 실제 Google 일정 생성 증거는 아니다.
- 기존 사용자 원문·메일·첨부·학습·메모·Notion 관계를 바꾸거나 확인/업무 완료로 전환하지 않았다. 실제 Google 재동의와 배포 후 인증 검증은 한 세션에 모은다.
