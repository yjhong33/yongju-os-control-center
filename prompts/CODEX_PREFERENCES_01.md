# Codex 작업 프롬프트 — PREFERENCES-01 (설정값을 계정에 저장: 이름·시작 화면·캘린더 기본 보기·배지)

```text
너는 YONGJU OS Control Center(yjhong33/yongju-os-control-center)의 backend engineer다.
prompts/CODEX_BACKEND.md의 시작·금지·검증·반환 규칙을 먼저 읽고 따른다.
기준: codex/mobile-deploy 최신. 새 브랜치 codex/preferences-01.
계약: docs/contracts/settings-preferences.md (proposed). 참고 구현: /api/display-settings
(app/api/display-settings/route.ts, lib/life/display-settings-api.mjs, drizzle/0024_ux_18_account_display_settings.sql).

[배경]
Settings가 사용자 설정 목록으로 바뀌었고(2026-11-22~23), 새 설정값은 지금 기기별 localStorage("yj-prefs")에만 저장된다
(app/components/v2/settings/preferences.ts). 아이폰에서 바꾼 이름이 웹에서는 "Yongju Hong"으로 보이는 등 기기마다 다르다.
아래 4개 값은 계정에 저장해 모든 기기에서 같게 보여야 한다. 글자 크기·동작 줄이기는 기기별로 남긴다(이번 범위 아님).

| key          | 값                                                        | 기본값 |
| displayName  | 문자열(앞뒤 공백 제거, 1–24자) 또는 null(= "Yongju Hong")   | null   |
| startScreen  | home · calendar · attention · projects · 30days           | home   |
| calendarView | month · week · day                                        | month  |
| tabBadge     | boolean                                                   | true   |

[요구사항]
1. GET /api/preferences → 200 { ok: true, item: { version, displayName, startScreen, calendarView, tabBadge } }.
   저장된 행이 없으면 기본값과 version: 0. 마이그레이션 전이면 503 { code: "schema_required" }.
2. PUT /api/preferences body { expectedVersion, displayName?, startScreen?, calendarView?, tabBadge? }
   - 보낸 키만 바꾸고 나머지는 유지. expectedVersion으로 compare-and-swap(불일치 409 { code: "version_conflict" }).
   - 모르는 키·잘못된 값·25자 이상 이름은 400 { code: "invalid_contract" }. 빈 문자열 이름은 null로 저장.
   - 성공 200 { ok: true, item }(version +1). 401은 기존 인증 규칙 그대로.
3. 인증·소유자 범위는 /api/display-settings와 동일(getChatGPTUser, user_id 기준). 다른 사용자 데이터 접근 불가.
4. 저장소: 새 테이블(예: account_preferences, user_id PK, 4개 컬럼, version, updated_at)을 추가형 마이그레이션 파일로만 만든다.
   기존 테이블·데이터 변경 금지. 원격 D1 적용은 하지 않는다 — 사용자 승인 후 기존 ops/d1-apply-* 절차로 별도 진행.
   (docs/MOBILE_DEPLOY.md: schema가 baseline과 달라지면 자동 배포가 멈춘다. baseline을 임의로 갱신하지 말 것.)
5. 계약 문서 docs/contracts/settings-preferences.md의 Status를 implemented(원격 미적용)로 바꾸고 실제 응답 예시·오류 코드를 적는다.

[금지] 프론트(app/components/**, app/settings/** 등 UI) 수정, 비용 발생, 새 비밀값, 원격 마이그레이션 실행,
main·codex/mobile-deploy push, 배포, LLM 제공자 API 호출.

[테스트] 기본값 응답(행 없음), 부분 PUT이 다른 키를 보존, version CAS(409), invalid 값·모르는 키(400),
이름 trim·24자 경계·빈 문자열→null, 소유자 격리(다른 user_id), 미적용 스키마에서 503 schema_required.
pnpm validate:project, node --test tests/*.test.mjs, pnpm build 통과.

[반환] 변경 파일, 마이그레이션 파일명과 원격 적용 필요 여부, 응답 예시, 테스트 결과. 브랜치를 origin에 push.
원격 적용·머지 후 프론트(Claude)가 preferences.ts를 계정 값 우선 + localStorage 캐시로 바꾼다.
```
