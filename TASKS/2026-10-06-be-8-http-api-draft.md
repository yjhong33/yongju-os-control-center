# TASK — BE-8 후속 HTTP/비동기 D1 adapter 초안

## 상태

- 상태: Completed (사용자 승인 로컬 API·비동기 D1·mock 통합·backend 인계 범위)
- 담당: Codex backend

## 목표와 의존성

BE-8.0b/0c/3a2 SQLite 내부 계약을 인증된 HTTP와 비동기 D1 repository로 확장하기 위한 설계다. `docs/contracts/notion-local-persistence.md`의 CAS/lease/unknown 보존을 D1 transaction/batch/조건부 저장으로 별도 입증해야 한다. HTTP 구현과 frontend 인계는 이번 승인 범위이며 UI 수정은 제외한다.

## 확정 API 계약

`docs/contracts/notion-app-api.md`를 단일 HTTP 계약으로 사용한다. 인증된 owner, D1 batch CAS/fence, 기존 상태 머신, mock/live evidence 분리를 유지한다. unknown 해결은 fresh read·새 사용자 확인·새 revision/preview를 필요로 하며 이전 원장을 유지한다.

## 완료조건과 승인 경계

- [x] 별도 사용자 승인·설계 검토·Ready.
- [x] 비동기 D1 CAS, 항목 claim/preview 소비/request intent 원자 저장과 다중 isolate 경합 검증.
- [x] 인증·다른 사용자 참조·상태별 HTTP 오류·멱등 요청·늦은 callback 검증.
- [x] frontend 연결용 확정 계약·변경 묶음, 관련/전체 테스트·validate/build/diff check. frontend 실제 wiring은 별도 담당.

이번 사용자 지시로 로컬 구현을 승인했다. 실제 Notion/운영 DB/Cron/배포를 포함하지 않는다. 추가 migration 필요 여부는 다음 baseline에서 판정한다.

## 설계 검토 — Pass

- 기존 정책·메모리/SQLite 상태 머신을 재사용하고 D1 batch CAS/fence·await 저장 경계만 추가한다. 서버 인증 소유자를 사용하고 body의 권한/base/transport 선택은 거부한다.
- target/매핑/읽기/링크/outbox/preview/apply/cancel/retry/conflict resolve를 하나의 API 계약과 backend 묶음으로 제공한다.
- 0005~0009는 보존한다. 현재 schema의 fixture-only CHECK를 재작성하지 않고 연결·transport evidence용 최소 append-only 테이블을 추가한다.
- 서버 live 승인·allowlist가 없으면 secret 접근 전 차단한다. 검증은 injected mock과 임시 실제 D1만 사용한다. frontend·운영·실제 Notion·Cron·배포는 금지한다.
- 중간에는 핵심 HTTP/D1 검증만; 묶음 완료 시 전체/문서/build/diff를 한 번 실행한다.

## 완료 증거

`docs/results/BE-8-app-api.md`: 실제 비동기 D1 HTTP 18개 및 전체 261개 통과, validate/build/diff Pass. 기본 live 차단·서버 secret 미사용. 신규 0010만 append. 기존 rollback fixture 제외 필터가 실패해 임시 DB에서 실행된 이탈을 결과에 기록했다. 단일 계약은 `docs/contracts/notion-app-api.md`, 실제 frontend UI·Notion·운영 반영은 완료 범위가 아니다.
