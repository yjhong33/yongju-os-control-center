# Curlio Personal OS — UX Flow Specification v1.1 (개선안)

**Status:** v1.0(PERSONAL_OS_FLOWS.md)을 대체하지 않는 개선 제안. 저장소·운영 앱 미확인 상태에서 요구사항 대비 검토 결과. 2026-11-07 (Day 2).

## v1.0 → v1.1 변경 요약

| Flow | 변경 | 이유 |
|---|---|---|
| A | 실험 목록 계층, Decision Journal 계획 단위, 공유 날짜 컨텍스트, 외부 프로젝트 과제 참조 연결 | 30/90일 확장, 장기 의사결정 기록, 복제 금지 |
| B | 기간 밖 분기, 실행 취소, 실패 원인, 내일 행동→과제 | 경계 처리, 오조작 복구, 회고→행동 연결 |
| C | 미래 날짜 비활성, 실패 원인 칩, Habits 탭 세그먼트, (habit,date) 멱등 PUT | 데이터 무결성, Insights 근거 |
| D | Demo/API 어댑터, 변경 큐+Idempotency-Key, KST 서버 계산, 지표 공식, 해석 레코드 근거 필수 | Demo 위장 금지, 시간대 독립 |
| E | 날짜 바 1개, 저장 후 제자리, 탭 전환 초안 유지+배지, 상위 이탈 시만 확인 | 맥락 유지, 텍스트 유실 0 |

## A

```mermaid
flowchart TD
    A[Curlio] --> B[Home / Dashboard - 기존]
    B --> C[Projects - 기존]
    C --> D[Personal · 10년 계획]
    D --> X[실험 목록<br/>30일 · 90일 확장 가능]
    X --> E[첫 30일 실험<br/>2026-11-06 ~ 12-05 KST]
    D --> DJ[Decision Journal<br/>계획 단위 · 날짜 무관]
    E --> DC((공유 날짜 컨텍스트<br/>Day N))
    DC --> T[Today]
    DC --> H[Habits]
    DC --> R[Reflection · 일일]
    E --> K[Tasks]
    E --> I[Insights]
    T --> T1[최우선 + 기한초과 open]
    T --> T2[원터치 완료 · 빠른 추가]
    T --> T3[습관 원터치 + 상태 시트]
    T --> T4[저녁 회고 진입 · 진행률]
    C2[다른 프로젝트 예: 사업화] -. 참조 연결 · 복제 없음 .-> T1
    K --> K1[필터 · 반복 규칙 · 편집 시트]
    H --> H1[4상태 세그먼트 · 7일 이력]
    R --> R1[6문항 + 자유 일기<br/>원문 보존]
    R -. 탭 전환 .-> DJ
    I --> I1[7일 / 30일 · 준비 중 상태]
    I --> I2[증거 기반 리뷰 → 다음 행동]
    I2 -. 과제 시트 프리필 .-> K
    I1 -. 근거 링크 .-> H1
    I1 -. 근거 링크 .-> R1
```

## B

```mermaid
flowchart TD
    A[Personal OS 열기] --> B{오늘 KST가 실험 기간 안?}
    B -->|아니오| O[기간 밖 안내 · 가장 가까운 Day로 이동]
    B -->|예| T[Today · Day N]
    T --> C{상황}
    C -->|아침 1분| M[최우선 과제 확인 · 기상/물 원터치]
    C -->|낮| D[과제 완료 · 추가 · 보류]
    C -->|저녁 3분| E[남은 습관 처리 → 실패 원인 칩]
    E --> EJ[6문항 회고 + 자유 일기]
    EJ --> NA[내일 바꿀 행동 → 내일 과제로 생성 선택]
    C -->|리뷰| HV[날짜 이동 / Insights]
    M --> X[낙관적 반영 + 저장 중 표시]
    D --> X
    NA --> X
    X --> S{서버 확인?}
    S -->|예| OK[저장됨 + 실행 취소 5초]
    S -->|아니오| ER[되돌림 또는 초안 유지 · 재시도]
    ER --> X
    OK --> T
    HV --> T
```

## C

```mermaid
flowchart TD
    A[습관 행 · 선택 날짜] --> F0{미래 날짜?}
    F0 -->|예| DIS[입력 비활성 · 사유 표시]
    F0 -->|아니오| B{입력}
    B -->|원터치 체크| C{현재 = 완료?}
    C -->|아니오: 미확인/실패/N/A| D[완료로 변경]
    C -->|예| E[미확인으로 되돌림]
    B -->|상태 버튼 / 키보드| F[상태 시트 · 라디오 4개]
    B -->|Habits 탭| SEG[세그먼트 4상태 직접 선택]
    F --> G[완료 · 실패 · 해당 없음 · 미확인]
    G -->|실패| RS[원인 칩 선택 · 선택 사항]
    D --> S[PUT habit,date 멱등 키]
    E --> S
    G --> S
    RS --> S
    SEG --> S
    S --> R{저장됨?}
    R -->|예| V[확정 · 지표 갱신 · 실행 취소 토스트]
    R -->|아니오| X[이전 상태로 되돌림 + 행에 오류 표시]
    X --> Y[재시도]
    Y --> S
    V --> Z[같은 날짜 유지]
```

## D

```mermaid
flowchart TD
    U[인증 사용자] --> UI[React Personal OS]
    UI --> Q[변경 큐 · idempotency key]
    Q --> AD{어댑터}
    AD -->|API 확인 전| DEMO[Demo 어댑터 · 메모리 · DEMO 배지]
    AD -->|API 확인 후| API[기존 인증 API / 신규 엔드포인트]
    API --> AUTH[소유권 검증 owner_id]
    AUTH --> VAL[검증 · KST 날짜 서버 계산 · 기간 체크]
    VAL --> DB[(D1 · 스키마 확인 후 확정)]
    DB --> P[Plan / Experiment 기간]
    DB --> T[Tasks · 반복 인스턴스 · 외부 과제 참조]
    DB --> H[Habit 정의 · 일일 로그 unique habit,date]
    DB --> R[Reflection 원문 · Decision 원문]
    T --> AG[집계: 성공률 = 완료/완료+실패 · 기록률 별도]
    H --> AG
    AG --> I[Insights]
    R -. 향후 선택 .-> AI[해석 레코드 · 별도 테이블 · 근거 id 필수]
    AI -. 근거 연결된 것만 .-> I
    DB --> ACK[확정 응답 · 서버 version]
    ACK --> UI
    DEMO --> ACK2[Demo 확인 · 저장 아님 명시]
    ACK2 --> UI
```

## E

```mermaid
flowchart TD
    P[Projects - 기존] --> E[실험 상세 · 헤더 + 날짜 바 + 탭 5개]
    E --> T[Today]
    E --> K[Tasks]
    E --> H[Habits]
    E --> R[Reflection]
    E --> I[Insights]
    T --> Q[원터치 과제/습관] --> T
    T --> HS[습관 상태 시트] -->|저장/취소/Esc| T
    T -->|저녁 회고| R
    K --> KS[과제 편집 시트] -->|저장/취소| K
    R --> RD[일일 회고]
    R --> DJ[Decision Journal]
    I --> WR[증거 기반 리뷰] -->|다음 행동| KS
    DT[공유 날짜 바 · 이전/다음/오늘] -. 같은 날짜 .-> T
    DT -. 같은 날짜 .-> H
    DT -. 같은 날짜 .-> R
    R -->|탭 전환 시 미저장 초안| G[초안 유지 + 탭 배지]
    E -->|뒤로, 미저장 초안 있음| GD{초안 버리기 확인}
    GD -->|유지| E
    GD -->|버림| P
```

## 지표 정의

- 습관 성공률 = 완료 ÷ (완료 + 실패). 미확인·N/A 제외. 분모 0이면 '—'.
- 기록률 = (완료 + 실패 + N/A) ÷ 기간 일수. 별도 표기.
- 준비 중: 7일 요약은 기록일 3일 이상, 30일 요약은 10일 이상부터 비율 노출.
