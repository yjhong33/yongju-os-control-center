# Codex 작업 프롬프트 — WEATHER-DAILY-02 (맑음/흐림 판정용 일조·운량 추가)

```text
너는 YONGJU OS Control Center(yjhong33/yongju-os-control-center)의 backend engineer다.
prompts/CODEX_BACKEND.md의 시작·금지·검증·반환 규칙을 먼저 읽고 따른다.
기준: codex/mobile-deploy 최신. 새 브랜치 codex/weather-daily-02.
계약: docs/contracts/weather-daily.md (WEATHER-DAILY-01 구현).

[배경]
30 Days 인사이트 "날씨별"이 9일 동안 맑은 날을 하나도 보여주지 않았다(사용자 제보).
Open-Meteo daily weather_code는 "그날 가장 심한 날씨"라서, 한 시간만 흐려도 3(흐림), 새벽 이슬비만 와도 51+(비)가 된다.
프론트는 임시로 "강수 1mm 이상 = 비·눈, code 0–2 = 맑음"으로 판정 중이다. 실제 체감과 맞추려면 일조·운량이 필요하다.

[요구사항]
1. GET /api/weather/daily 의 days[] 각 항목에 아래를 추가(기존 필드·순서·의미는 그대로):
   sunshineHours (sunshine_duration/3600, 소수 1자리), daylightHours (daylight_duration/3600, 소수 1자리),
   cloudCoverMean (cloud_cover_mean, %, 정수), precipitationHours (precipitation_hours).
   제공자에 값이 없으면 null.
2. 같은 Open-Meteo forecast(최근)·archive(과거) 무료 엔드포인트의 daily 파라미터에만 추가한다. 새 키·유료 제공자 금지.
   archive에서 지원되지 않는 변수가 있으면 null로 두고 근거를 보고한다.
3. weather_daily 캐시는 "날짜당 한 번, 불변"이다. 새 필드가 없는 기존 행은
   - payload에 schema 버전(예: v:2)을 두고, v<2 행은 그 날짜만 한 번 다시 받아 새 행으로 저장하거나(권장: location_version과 별개인 payload_version 컬럼 대신 payload 내부 v로 처리해 마이그레이션 없이),
   - 스키마 변경이 꼭 필요하면 추가형 마이그레이션 파일만 만들고 원격 적용은 하지 않는다(사용자 승인 필요).
   재요청은 날짜당 최대 1회, 기존 동시성 claim 규칙 유지.
4. 계약 문서 weather-daily.md에 새 필드와 권장 판정 규칙을 적는다:
   맑음 = sunshineHours/daylightHours ≥ 0.5 (또는 cloudCoverMean ≤ 40),
   흐림 = 그 외, 비·눈 = precipitationMm ≥ 1 (precipitationHours ≥ 1 보조).

[금지] 비용 발생, 새 비밀값, 원격 마이그레이션 실행, 프론트(app/** UI) 수정, main·codex/mobile-deploy push, 배포.

[테스트] 새 필드 매핑, 제공자 null 처리, v1 행 1회 재요청 후 v2 저장(이후 재요청 없음), 동시 claim, 기존 응답 필드 불변.
pnpm validate:project, node --test tests/*.test.mjs, pnpm build 통과.

[반환] 변경 파일, archive 변수 지원 여부와 근거, 마이그레이션 필요 여부, 테스트 결과. 브랜치를 origin에 push.
머지 후 프론트(Claude)가 판정을 일조·운량 기준으로 바꾼다.
```
