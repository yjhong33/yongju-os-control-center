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
