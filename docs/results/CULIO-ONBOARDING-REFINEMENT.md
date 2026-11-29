# CULIO-ONBOARDING-REFINEMENT

## Outcome

Completed — 구현 및 로컬 최종 검증 완료. 사용자 요청대로 첫 화면의 선택지를 줄이고, 기존 실제 인사이트의 차트·팔레트를 그대로 사용했다. 이미지 생성으로 앱 화면을 새로 그리지 않았다. 실제 로컬 실행 캡처와 합성 이력으로 목업을 만들었다. 운영 배포/원격 DB/실제 계정 이전 없음. 기준 `de28eeb`, 작업 브랜치 `codex/culio-value-first-onboarding`.

## 변경 파일

| 파일 | 목적 |
|---|---|
| `lib/oidc/landing.mjs` | primary 게스트 시작 하나, 작은 preview/login, 기존 인증 경로 유지 |
| `app/components/v2/personal-os/thirty-days-insight-panels.tsx` | 기존 account 차트·계산·상호작용의 공유 presenter |
| `app/components/v2/personal-os/thirty-days-insights.tsx` | 기존 account 읽기·오류·refresh wrapper 유지 |
| `lib/guest/model.mjs` | 기존 계산과 동일한 local input adapter, 관측 날짜 별도 유지 |
| `app/components/v2/guest/{local-insights.tsx,guest-workspace.tsx,guest.css}` | 로컬/예시에서 같은 실제 차트 사용, 2개 graph 탭44px, 원격 fetch/link 차단 |
| `tests/onboarding-refinement{.test,.browser}.mjs` | 계산 동등성, 작은 링크/기존 로그인, 브라우저 API0·예시 불변·관측 임계값·테마·동작 줄이기 |
| 기존 guest browser/worker, English 테스트 | 새 라벨/공유 renderer 동작 회귀 검증 |
| task/계약/상태/화면 증거 | 승인 범위·모바일 목업·제약 기록 |

## 목업과 실제 동작

`docs/evidence/onboarding-refinement/mockup-board.png`: 실제 실행한 welcome/날짜별/요일별/항목별·회복력 화면을 나란히 배치했다. 예시30일 계산은87%,59/68,관측30일. 날짜별 막대/평균선과 요일별 막대/항목별 달성률/회복력/연속 기록은 기존 실제 컴포넌트와 동일하다. 더 많은 색을 쓰기 위해 임의 팔레트를 만들지 않고 기존 라벤더·세이지·크림·파란 평균선과 section icon tone을 유지했다. 정지 캡처이며 실제 browser에서 기존 chart animation과 reduce-motion도 검증한다.

## 검증 결과

| 명령/확인 | 결과 | 근거 |
|---|---|---|
| focused Node | Pass | 24/24: local/account 계산·관측 경계·landing·기존 인사이트·언어 |
| 타입 검사 | Pass | `pnpm exec tsc --noEmit` 오류0 |
| lint | Pass | 오류0, 기존 경고52 (이전56에서 감소) |
| docs | Pass | 13파일 |
| 친구용 build | Pass | data-free shell11개 |
| 친구용 gateway/OIDC | Pass | 8/8: guest/public 경계·기존 인증 |
| guest 종단 브라우저 | Pass | CRUD·오프라인·이전 응답유실 재시도·2탭·저장오류·8가지 화면 |
| refinement 브라우저 | Pass | 320/390/430/1440 × Light/Dark; overflow0, graph 탭44px, API0, demo 기기 DB 미생성, 7일 요일 패턴 제한, reduce-motion; 인증된 기존 account도79%,30일→최근7일,날씨별 탭·계정 항목 링크 회귀 통과 |
| spacing / design audit | Pass | 각각13화면 × Light/Dark=26화면 |
| 개인용 build / 전체 Node | Pass | shell11개; 816/816, 실패/skip0, 276.9초 |

중간 전체 검사에서 개인용 검사 중 친구용 산출물이 같은 dist에 쓰여 일부 route assertion이 실패했다. 이를 통과로 집계하지 않는다. 친구용은 독립 mirror에 고정하고, 개인용 dist를 다시 빌드한 뒤 전체 검사를 재실행하여816/816 통과했다. 기능 수정으로 실패를 숨기거나 테스트 조건을 완화하지 않았다.

## 완료조건 판정

- [x] 시작 버튼 하나만 강조하고 preview는 작은 텍스트 링크. Google/Kakao 기존 경로 유지.
- [x] 새로 그린 데모 차트 대신 기존 실제 account presenter 재사용.
- [x] 예시/로컬은 원격 fetch나 account item 링크 없이 동작.
- [x] 기간/요일 임계값·계산·readonly·기기 원본 보존.
- [x] 최종 전체 검사·증거 정리 완료. 같은 작업 브랜치에 커밋·push (배포 브랜치 제외).

## 가정과 남은 위험

기존 사용자 확인대로 현재 저장소가 이름만 바뀐 Culio/30 Days 실제 소스다. 계정 UI의 기존 전체/이번 주/최근7일은 유지하고 guest의7/30/90일만 로컬 window로 제한한다. 계정 연결·일정·메일·전체 guest 레이아웃을 이번 변경에서 재설계하지 않았다. 실제 Google/Kakao 로그인·실기기 Safari/PWA lifecycle·실제 계정 이전은 미검증이다. 기존 snapshot2000행/1MiB 제한, 브라우저 데이터 삭제 시 로컬 손실 가능성, 운영 공개 전 독립 보안 검토는 앞선 보고서와 같다.

## 외부 영향과 후속

운영 배포/새 리소스/원격 migration/실제 데이터 이전/main·배포 브랜치 push 없음. 기존 인증·token·scope 값 미변경. 후속 출시에서는 실제 로그인과 기기 검증을 수행한다.
