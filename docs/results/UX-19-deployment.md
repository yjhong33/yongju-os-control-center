# Codex Result Report — UX-19 approved deployment

## Outcome
- 상태: Partial — 승인된 0025 적용 완료, 기존 Worker 배포 진행.
- 소스: codex/ux-19-integration (262bf7a/16d7ff8의 검증된 UX19 runtime, backend 7dbca7c와 동일). 이번 변경은 승인 bundle/적용 기록뿐이며 runtime 코드 변경 없음.

## 변경 파일
- scripts/mobile-deploy-migrations.json: 명시 승인·실제 적용한 0025/schema/journal/snapshot의 정확한 hash만 활성 bundle에 추가. 원래 baseline과 remote history 검사 유지.
- docs/approvals/UX-19-0025*: 기존 승인 패킷에 사용자 후속 승인·정확한 적용 증거 추가.
- TASKS/2026-10-23-ux-19-deploy.md: 내부 Ready와 승인/복구/검증 범위.

## 인증·7403 조사
- 현재 shell에는 API_TOKEN/D1_READ_TOKEN/API_KEY/EMAIL/ACCOUNT_ID override 없음. Wrangler는 기존 로컬 저장 OAuth를 사용한다. token/refresh token 값은 출력·문서·client에 저장하지 않았다.
- 기존 scope는 user:read, offline_access, account:read, workers_scripts:write, workers_tail:read, d1:write. 기본 login이 안내하는 AI/email/queue 등 추가 scope는 요청하지 않았다.
- 이전7403 오류 파일시각14:30:23.986UTC 뒤 OAuth 설정mtime14:30:26.179UTC(유효기한15:30:25UTC) 갱신이 확인됐다. 현재 whoami와 같은 계정의 D1/Worker settings200, SQL 조회도 성공. 인증 갱신 전후 상태 차이가 원인으로 보이나 당시 token을 보존하지 않아 만료/일시 권한 중 세부 원인은 단정하지 않는다.
- 잘못된 대상에 접근해 쓰지 않았으며 이번 작업에서 사용자 재로그인·자격증명 재입력·권한 확대는 필요하지 않았다. GitHub Actions는 별도 기존 CLOUDFLARE_API_TOKEN/기존 D1-read token을 사용하며 값은 읽지 않았다. account variable은 같은5969393c681c24f1c7ffffe855da74e8, 기존 FREE_CONFIRMED=true 확인.
- 인증 우선순위 근거: [Cloudflare 공식 Wrangler 명령 문서](https://developers.cloudflare.com/workers/wrangler/commands/general/). 기본 login의 추가 scope 경고는 새 권한이 필요한 증거로 사용하지 않았다.

## 대상·백업·0025
- Worker yongju-os-private-trial settings의 DB binding = e04c7fec-66e9-439c-8c06-4ffd786b3bf1. D1 metadata name/id 모두 사용자 승인과 일치.
- 적용 전 migration25개(0024), confirmed_at 없음, repo와 이전 migration 이름 전부 일치.
- 백업: 이 worktree `.sites-runtime/private-backups/ux19-pre-0025.sql`, 비추적 parent0700/file0600, 773500 bytes, sha256 b297c72072eb4139a7e9005a91047d0f1336fbba1615e85872a300e9734273bc. 업무/인증 자료가 있으므로 내용 출력·공유·커밋하지 않았다.
- SQLite 격리 복원 integrity_check=ok, FK위반0, 기존62테이블 schema/행수 원격과 일치. 복원본에서 정확한ALTER 적용 후 integrity/FK 정상.
- 정상 migration command는 pending0025 하나만 적용: `ALTER TABLE library_items ADD confirmed_at text;`. SQL hash c3c8a0344b8ebe255f7e3dd15700b132b03d417dcd0c0fcc9cf821193bcd121a.
- 적용 후 history26번째0025 및 nullable TEXT확인. 업무 행수 모두 보존, d1_migrations25→26만 증가. library64건 중 confirmed0. read_at/Archive/원문 backfill·메일 상태 변경·삭제 없음.
- 상태 불명확/다른 대상이면 쓰지 않는 사전조건과 DB데이터를 삭제하지 않는 rollback조건 유지. 이전 Worker 코드와 nullable 컬럼 호환, 새 확인값 보존.

## 검증 결과
- 동일 runtime의 유효한 최종527/527·build·type/lint 및 UX19/UX06/UX09 browser 증거는 docs/results/UX-19-integration.md를 재사용.
- 활성 승인 manifest 영향 검사20/20: mobile-deploy, migration-metadata, mail-confirmation, built Worker confirm. fail/skip/cancel0.
- 정확한 source해시로 prepareMobileDeploy Pass, remote history26개와 local migration26개 일치 gate Pass.
- 배포 CI의 최종 build/전체 검사·배포 결과는 후속 갱신한다.

## 완료조건 판정
- [x] 현재 인증 방식/기존 OAuth 복구 상태 및 대상/binding 확인
- [x] 적용 직전 backup·격리 복원·기존 schema/행 수 검증
- [x] 승인된0025만 적용, history/schema 확인
- [ ] 기존Worker 배포 및 실제 확인

## 외부 영향과 승인
사용자가 정확히 승인한 기존 시험 D1 ALTER와 history만 추가했다. 원격 메일/확인/Archive/원문/업무 자료를 임의 수정하지 않았다. 새 credential·권한·리소스·비용·공개·AI·메일발송·삭제 없음. main병합 없음.

## 잔여 위험·후속
실제 사용자 메일 Confirm을 자동 누르지 않는다. 쓰기·재조회·재로그인·집계는 합성 D1/같은 built runtime 증거로 검증하고 실제앱에서는 읽기만 수행한다. 실제 설치 Android/iOS OS splash/WebAPK 갱신·실기기 터치는 남은 확인이다. DB rollback을 위해 새 컬럼/사용자 확인값을 DROP/삭제하지 않는다.
