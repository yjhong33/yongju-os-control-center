# Codex Result Report — UX-09

## Outcome
- 상태: Partial — backend 영향 검증 완료, Claude 최종 UI 통합·전체 검사·배포 대기.
- 기준 소스: origin/main e6a7ef0 → 검증된 기존 비공개 Worker 소스 6ac38cf fast-forward 재사용. main 정합성 불일치는 실제 존재하며 main을 임의 갱신하지 않는다.
- 이전 UX-08 실제 배포: 6ac38cf, Actions 39495702718 success, 418/418, Worker ed738923-1439-4bb6-8712-0842300dd2ce. UX-08 TASK의 배포 대기는 이 실제 증거로 대체된다. Calendar 재동의/실제 쓰기 성공은 아직 확인하지 않았다.

## 변경 파일
| 파일 | 목적 |
|---|---|
| lib/oidc/auth.mjs | 중간 폼 없이 동일 provider로 진입, 강제 계정 선택 제거, 실패 재시도·기존 세션 보존 |
| lib/projects/*review-api.mjs | 고정 출처·revision·CAS 기반 특허 확인/취소; 기존 Lam 원장 namespace 재사용 |
| lib/gmail/message-metadata.mjs, workspaces-api.mjs, transport.mjs | 실제 헤더/SENT 근거 방향·상대방·snippet, 기존 readonly 권한으로 메타 보충, 계정별 Gmail 보조 링크 |
| lib/projects/program-api.mjs | 중복 source 등록 억제, 변경알림 bind 오류 수정, 실제 출처 성공/실패를 daily deadline 실행과 분리 |
| drizzle/0023*, db/schema.ts | 기존 원문 보존한 메타 table additive migration |

## 검증 결과
| 명령/확인 | 결과 | 증거 요약 |
|---|---|---|
| OIDC+특허 확인 테스트 | Pass | 7/7: 자동진입, 취소 중단, retry, returnTo, 저장/undo/restart/revision/owner/CAS |
| 메일·지원사업 영향 검사 | Pass | 10/10: 정확한 주소/SENT, HTML inert text, 출처 변경 알림/실패 유지/주기 bound |
| 기존 데이터 격리 복원·내보내기 | Pass | 9/9: 0022 과거 검사와 0023 신규 복원, 원문·관계·원장 보존 |
| pnpm exec tsc --noEmit | Pass | backend 변경 시 타입 오류 없음 |
| 최종 전체 검사/빌드/UI/외부 | Pending | Claude 최종 소스 후 실행 |

## 완료조건 판정
- [x] backend 데이터/액션 계약과 영향 검증
- [ ] Claude 최종 UI/API 통합 및 필수 전체 검사
- [ ] migration 백업/격리 복원/실제 적용 및 배포 증거
- [ ] 실제 인증/기기 확인 또는 정확한 미검증 인계

## 가정
- Calendar 대상은 승인된 본인 기본 캘린더로 유지한다. 읽기 전용/secondary 쓰기 권한 확대 없음.
- 실제 alias 목록을 요청하는 새 Gmail 설정 권한 없이 SENT 및 정확한 계정 헤더로만 분류한다. 근거 없는 과거 메일은 unknown.
- 현재 installable PWA manifest/service worker는 없다. 홈 화면 바로가기의 standalone 형태와 일반 브라우저 차이를 확인하며 실기기 검증은 별도로 구분한다.

## 잔여 위험
- 실제 Google OAuth 동의/외부 생성과 모바일 기기 실행은 아직 검증하지 않음.
- 기존 Cron은 등록된 공식 URL 변화/명시적 확정 마감 추적용이다. 임의 신규 공고의 자동 발견·자격/날짜 확정은 하지 않는다.
- Open-Meteo CC BY 4.0 출처 의무는 [공식 terms](https://open-meteo.com/en/terms)(2026-10-21 확인) 기준 상세/설정에 유지한다.

## 외부 영향과 승인
- 발송·공개·새 비용·삭제·새 자원 없음. 비밀값 저장/출력 없음.
- 사용자 OAuth 동의는 직접 수행. 기존 동일 비공개 Worker 배포 승인만 재사용, main 병합/원본 Sites 변경은 별도 승인 경계.

## 후속 작업
Claude UX-09 최종 커밋/인계 직접 확인 후 통합·검증·승인된 같은 Worker 배포. 다른 대화에 메시지 발송 없음.
