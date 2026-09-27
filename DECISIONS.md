# Decisions

## D-001 설계 우선

중요 기능은 실행용 설계 프롬프트와 독립 검토 후 구현한다.

## D-002 제품 본부와 개발팀

Work는 제품·PMO·승인을, Codex는 저장소 기반 구현·테스트를 맡는다.

## D-003 비공개 기본값

사이트와 저장소는 owner-only/private를 기본으로 한다.

## D-004 데이터 전환

Notion을 초기 원천으로 재사용하고, 실행 데이터는 사이트 DB로 점진적으로 이동한다.

## D-005 외부 행동

메일 발송, 외부 공개, 비용, 제출과 삭제는 명시적 승인 없이는 실행하지 않는다.

## D-006 Git 작업 계약

TASK 하나당 독립 브랜치와 PR을 기본으로 하고 필수 검증과 검토가 통과한 변경만 main에 squash merge한다.

## D-007 연결 상태의 증거

GitHub, Codex Cloud, Notion 연결은 실제 run ID, 권한 확인 또는 실데이터 결과가 있을 때만 완료로 기록한다. 준비된 adapter와 문서는 연결 증거가 아니다.

## D-008 첫 Codex 왕복 증거 기준

READY-001은 실제 task ID, 독립 브랜치, 변경 diff, 필수 검증 로그, PR, squash merge 커밋과 owner-only 배포 ID를 모두 확보한 뒤 완료로 판정한다. GitHub 자기 승인이 불가능한 단독 소유 저장소에서는 체크리스트 기반 독립 검토 결과와 테스트 증거를 PR 본문에 기록한다.

## D-009 Notion 캐시의 정직한 표시

ChatGPT Notion 연결로 실제 조회한 데이터라도 배포 런타임이 같은 OAuth를 재사용하지 못하면 `notion_cache/cached`로 표시한다. 조회 시각을 함께 노출하고 `connected` 또는 실시간으로 표현하지 않는다.

## D-010 Notion live 인증 경로

ChatGPT Notion OAuth는 Sites 런타임 재사용 경로가 공식 문서에 확인되지 않았으므로 사용하지 않는다. live 읽기는 Read content만 부여한 Notion internal connection과 Sites의 hosted secret `NOTION_API_TOKEN`, environment value `NOTION_DATA_SOURCE_ID` 조합으로 구성한다.
