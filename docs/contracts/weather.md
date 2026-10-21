# 날씨 API — 개인 사용

인증된 owner별 위치·캐시를 D1에 저장한다. 실제 제공처는 Open-Meteo 무료 비상업 API이며 자동 위치 접근을 요구하지 않는다. [공식 이용 조건](https://open-meteo.com/en/terms)은 일 10,000 미만·시간5,000 미만·분600 미만, 출처 CC BY 4.0을 요구한다. 이 비공개 개인 앱은 광고/구독/상업 서비스에 사용하지 않는다.

| endpoint | 요청/응답 |
|---|---|
| GET /api/weather/locations | 선택 가능한 국내 주요 도시의 label/latitude/longitude |
| GET /api/weather/location | `{ok,location:null 또는 label/latitude/longitude/version}` |
| PUT /api/weather/location | `{label,latitude,longitude,expectedVersion}` → 저장 location; 최초0, 이후 CAS version |
| GET /api/weather | `{ok,state:not_connected|current|stale|unavailable,location,data,fetchedAt,code}` |

위치는 도시 선택 또는 명시적 좌표 설정으로 저장한다. 범위는 위도[-90,90]·경도[-180,180], label80자. body 사용자 ID/URL/추가 key는 거부한다. 미인증401, CAS409, 입력400, 저장503. DB 저장과 실제 날씨 조회 실패는 별개다.

data는 temperature/feelsLike(°C), precipitation(mm), weatherCode, basisAt(KST offset), source=open_meteo, attribution{name,url,license}. UX-09 사용자 요청에 따라 홈 기본 줄에는 기준 시각을 표시하고, 같은 날씨의 상세(한 번 펼침)와 설정 › 날씨에서 Open-Meteo 출처·CC BY 4.0 및 링크를 제공한다. 출처를 제거하거나 사이트가 원 데이터를 만든 것처럼 표시하지 않는다. 데이터는 예보 모델의 현재 추정값이며 현장 관측이라고 표현하지 않는다. 서버 캐시15분, 같은 사용자·지역 버전의 조회 시도 최소1분 간격, 원자적15초 claim. 최대24시간 저장본은 stale, 없거나 만료하면 unavailable. 위치 변경 시 이전 지역의 데이터는 표시하지 않는다. mock 테스트 source=local_fixture이며 실제 성공 증거와 구분한다. 자동/예약 조회 없음.

지역 버전이 바뀌면 이전 지역의1분 재시도 제한은 새 지역에 적용하지 않는다. 진행 중인15초 claim은 지역 변경 시에도 존중한다. 새 지역의 캐시가 준비되지 않으면 data=null/unavailable이며 이전 지역 payload를 표시하지 않는다. 늦게 끝난 읽기는 owner/claim token/지역 버전/현재 설정 버전 조건으로 저장을 차단한다. 실패해 fetched_at이 null인 행을 fresh cache로 취급하지 않는다. schema·응답 계약 변경 없음.

2026-10-21 확인: [제공처 조건](https://open-meteo.com/en/terms) 및 [CC BY 4.0 공식 요약](https://creativecommons.org/licenses/by/4.0/)을 기준으로 표시 위치를 상세/설정으로 정한다. 출처와 라이선스 링크, 예보 모델·기준 시각은 유지하고 접근성 확대를 막지 않는다. 날씨 수치의 의미를 바꾸는 가공은 추가하지 않는다.
