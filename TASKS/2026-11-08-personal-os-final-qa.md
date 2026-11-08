# TASK — Personal OS final integration QA and release readiness

## 상태
- Completed locally on `codex/personal-os-final-qa`; PR/review and production migration/deploy approval remain pending. 사용자 직접 지정 full-stack QA/DB/배포 준비.
- 최신 origin/main e6a7ef0에서 새 브랜치를 만들고 검증된 통합 3ef8f7c를 이력 보존으로 포함한다.

## 목표·범위
실제 소스·Git·Sites 배포·D1을 대조하고 누락을 수정한다. 로컬 실제 API 브라우저, DB/회귀/타입/린트/빌드와 추가 UX 검증을 수행하고 A–H 결과를 기록한다.

## 설계 검토
Pass, Codex 자체 검토 2026-11-08. 기존 모델·계약·Claude UI와 사용자 격리 재사용. 운영은 읽기 전용 audit만 먼저 수행한다. 새 운영 쓰기 이전에 대상/변경/복구 가능한 backup/rollback을 구체화하고 사용자 승인을 받는다.

## 완료조건·검증
- test:all, test:personal-os:e2e, typecheck, lint, validate:project, build
- 모바일 360/390/430, tablet, desktop, 키보드/labels/reduced motion 및 색상 모드 확인
- DB migration 순서·unique·기존 source 보존과 rollback 복구 drill
- 배포 provenance·권한·backup 가능성·승인 경계·미검증 기능 분리

## 승인과 중단
운영 migration/배포는 구체적 계획 보고 후 별도 사용자 승인 필요. 운영 데이터 삭제/공개 확대/force push 금지. 배포 권한/백업/소스 정합성 불명확 시 운영 변경하지 않고 증거와 해결책 보고. PR/main 반영은 협업 정책을 따른다.
