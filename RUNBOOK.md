# Runbook

## 변경 전

- TASK 완료조건 확인
- TASK 상태가 Ready인지 확인
- `DESIGN_REVIEW_CHECKLIST.md` 판정 확인
- 현재 배포와 데이터 영향 확인
- 비밀값과 외부 쓰기 여부 확인

## 검증

- 의존성 설치
- `pnpm validate:project`
- TASK 지정 테스트
- `pnpm build`
- 핵심 화면 smoke test
- 모바일·데스크톱 확인
- 승인 경계 확인

## 배포

- 검증된 커밋과 빌드만 저장
- 비공개 배포
- 배포 상태와 URL 확인
- PROJECT_STATE와 증거 갱신

상세 차단 조건은 `QUALITY_GATES.md`, 브랜치와 병합은 `DEVELOPMENT_POLICY.md`를 따른다.

## 실패

- 이전 성공 버전 유지
- 실패 단계·원인·영향 기록
- 같은 오류는 두 번까지만 자동 재시도
- 이후 작업을 축소하거나 우회안을 작성

## Notion snapshot 관측·복구

- Mission Control의 Notion live 상태와 D1 persistence 상태를 별도로 확인한다.
- persistence `schema_mismatch`는 Worker expected schema와 저장 row version 불일치다. 배포를 중단하고 기존 migration journal과 마지막 성공 Sites 버전을 확인한다.
- persistence `migration_missing`은 알려진 table/column 부재를 안전하게 축약한 상태다. 기존 migration journal과 Sites database overview를 확인하되 자동 적용하지 않는다.
- persistence `unavailable`은 binding 부재 또는 기타 D1 장애를 안전하게 축약한 상태다. 원본 오류를 UI나 로그에 복사하지 않는다.
- persistence 실패는 요청 안에서 재시도하지 않는다. Notion live가 성공하면 사용자 응답을 유지하고 다음 정상 요청에서 다시 관측한다.
- snapshot 복구는 credential-free 임시 SQLite에서 기존 migration → 저장 계약 → 새 store load 순서로 먼저 drill한다.
- Worker rollback은 직전 성공 Sites 버전을 배포한다. schema가 바뀌지 않은 변경만 자동 rollback 후보로 본다.
- `db/rollback/*.sql`은 destructive 절차다. production table/row 삭제 영향과 복구 가능성을 확인하고 명시적 승인을 받은 뒤에만 적용한다.
- migration 적용 경계가 불명확하면 같은 archive를 재배포하거나 migration history를 수정하지 않는다.
- Mission Control의 Recovery Check는 점검 결과와 권장 조치일 뿐 복구 실행 증거가 아니다. `자동 실행 없음`과 승인 필요 여부를 확인한다.
- `schema_mismatch`의 이전 Worker 재배포와 `migration_missing`의 production migration 적용은 대상·영향·복구 가능성을 한 건의 승인 요청으로 제시한 뒤에만 실행한다.

## UX-09 지원사업 공식 신규 공고 연결

등록한 공식 페이지의 변경 확인과 기업마당 신규 공고 수집은 별개다. 기존 Worker의 주간·일간 Cron을 재사용하며, 새 자원·새 주기·유료 자동화를 만들지 않는다. `BIZINFO_API_KEY`가 없으면 신규 공고 API를 호출하지 않는다. 등록된 출처가 없으면 추적 중으로 표시하지 않는다.

1. 본인이 [기업마당 공식 지원사업 API 안내](https://bizinfo.go.kr/apiDetail.do?id=bizinfoApi)에서 이용 조건을 확인하고 해당 명세의 `crtfcKey` 서비스키 발급을 수행한다. 이 구현은 그 고정 RSS API용이며 다른 서비스키를 추측해 입력하지 않는다. 계정 생성·약관·새 비용이 필요하면 본인이 결정한다.
2. 기존 Cloudflare **yongju-os-private-trial** Worker의 Settings → Variables and Secrets에서 이름 `BIZINFO_API_KEY`, 종류 **Secret**으로 직접 등록한다. 값은 채팅·소스·일반 variable·스크린샷에 넣지 않는다. 다른 OAuth/Notion/Gmail/Calendar secret을 변경하거나 새 Worker를 만들지 않는다.
3. 앱의 특허 프로젝트 → 지원사업 → 출처 갱신 관리에서 기존 공식 출처를 등록하고 신규 공고 확인을 수행한다. 결과는 후보 추가/미연결/조회 실패를 구분한다. 키 존재는 실제 연결 성공 증거가 아니다.
4. 실제 성공은 해당 source의 `state=ok`, `lastSuccessAt`과 공식 원문을 확인한 후 기록한다. 제목·날짜·자격은 수집으로 사용자 확정값을 덮어쓰지 않는다. 새 일정·초대·신청·메일 발송은 하지 않는다. 최근20건·한 번 최대5개 후보의 제한된 범위이며 전수 수집이라고 보고하지 않는다.

0023 mail metadata migration은 기존 D1 백업·독립 복원·행 동일성·FK 검증 후 적용했다. Worker rollback 시 이 추가 table과 새 확인 상태를 삭제하지 않는다. 이미 통과한 동일 migration의 백업·원격 적용을 다시 실행하지 않는다.
