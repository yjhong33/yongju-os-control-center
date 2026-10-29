# Codex Result Report — UX-25 밝은 모드 "유리 방"

## Outcome

- 상태: **Completed**(frontend). 배포하지 않음.
- 한 줄 결과: 밝은 모드 배경이 CSS로 그린 밝은 방(창빛·벽·바닥)으로 바뀌었다. 패널은 반투명 유리 토큰으로 바뀌었다. 미지원 환경이나 투명도 감소 설정에서는 불투명 패널로 돌아간다.
- 브랜치: `claude/UX-25-light-glass`(worktree `../yongju-os-claude-ux25`), push 안 함
- 기준: `origin/codex/mobile-deploy` `70d7852` = 배포 소스(Actions run 40434230166 success)
- TASK: `TASKS/2026-10-29-ux-25-light-glass-room.md` · 설계: `docs/design/light-glass-room.md`

## 변경 파일

| 파일 | 변경 목적 |
|---|---|
| `app/components/v2/theme-light.css` | 방·유리 토큰과 fallback을 추가했다. 텍스트·초록·선 대비를 조정했다. 패널·카드·하단 바·사이드바·sticky 탭·메뉴·대화상자·달력 상자를 토큰으로 바꿨다. |
| `app/components/v2/settings/settings.css` | 테마 선택의 Light 미리보기 색(1줄) |
| `tests/ux25-light-glass.browser.mjs` | 신규 캡처·검증 |
| `docs/design/light-glass-room.md` | 설계·토큰표 |
| `docs/redesign-light/design-spec.md` | Siren 스펙에 대체 안내 2줄 |
| `docs/evidence/ux-25-light-glass/` | 전후 캡처 대표 세트, 비교 이미지 4장, `after/report.json` |

컴포넌트(TSX), API, D1, 인증, `app/layout.tsx`, manifest, 서비스워커는 변경하지 않았다.

## 위계

| 단계 | 대상 | 처리 |
|---|---|---|
| 섹션 패널 | `.v2-panel`, `.v2-list`, `.v2-today-list`, `.v2-disc`, `.v2-focus`, `.v2-tinted` | 반투명 .64, blur 14px(600px 미만 10px), 밝은 윗테두리, 부드러운 그림자 |
| 보조 카드 | Next Actions·프로젝트 카드, 종일 일정, 날씨, 빈 상태, 패널 안의 패널 | .58, **blur 없음**, 얇은 그림자 |
| 읽기 | 메일·저장 본문·표·LAM 블록, 메뉴, 달력 일정 상자 | .93, **blur 없음** |
| 막대 | 하단 바(`::before`에 blur), 사이드바, sticky 탭 | .74, blur 20px |

## 검증 결과

| 명령/확인 | 결과 | 증거 요약 |
|---|---|---|
| `pnpm validate:project` | Pass | 13 files |
| `pnpm build` | Pass | 최종 코드 |
| `node tests/ux25-light-glass.browser.mjs after` | Pass | 아래 항목 참고 |
| `node --test tests/*.test.mjs` | 536/536 | |
| `new-task-fab`, `mobile-zoom-tabbar`, `ux03-lam-polish` | Pass | |
| `ux11-mobile-polish` | Pass(재실행 3/3) | 첫 실행 1회 실패(:49 다크 키보드 바 이동, 250ms 대기). 이 단계는 다크 모드라 이번 변경과 무관한 타이밍 흔들림 |
| `next-actions-cards`, `ux19-cards-confirm-start`, `ux20-curlio-start` | Fail — **기준선 동일** | 미변경 `70d7852`에서 같은 단언 실패를 확인했다. 360 카드 높이 68/130, "⋯ above the check", 시작 화면 문구·기대색. 이번 변경과 무관 |
| 다크 모드 픽셀 비교(22장) | 불변 | 차이 0–0.8%. 무작위 ID에 따른 프로젝트 색, 동기화 시각, 설정의 Light 미리보기 색에서만 발생. 나란히 비교로 확인 |

`ux25-light-glass after` 검사 항목:

- 대상은 11개 화면 × light 360/390/430/1440이다.
- 가로 스크롤 0, 방 배경 적용, 텍스트·아이콘 blur 0.
- 화면당 blur 요소 10개 이하, blur 안의 fixed 요소 0, 하단 탭 44px 이상, 읽기 패널 불투명도 0.9 이상.
- 투명도 감소(CDP 에뮬레이션)에서 모든 패널이 불투명하고 blur가 0이다.
- 테마를 light → dark → light로 바꾸면 배경이 교체됐다가 복귀한다.

### 실제 데이터 vs 합성

- 모든 화면 검증은 로컬에서 했다. 빌드된 Worker, 격리 D1, 합성 owner를 썼다.
- 합성 데이터는 프로젝트 4개, 메일 5개, 표가 있는 저장 자료 1개, 합성 Google Calendar 일정 4개다.
- 실제 계정 데이터와 배포 사이트는 사용하지 않았다.

## 화면 캡처 (`docs/evidence/ux-25-light-glass/`)

- `compare/`(왼쪽 변경 전, 오른쪽 변경 후): `light-390-home-first`, `light-390-library-detail-first`, `light-390-project-detail-first`, `light-1440-home`
- `before/`·`after/`:
  - 홈: light 360·390·430, 1440
  - 저장 자료 상세: 390, 1440
  - 프로젝트 상세: 390
  - 달력: 월(390), 주(1440)
  - 설정: 1440
  - dark 390 홈
- `after/light-390-reduced-transparency.png`
- 전체 세트(69+66장)는 같은 명령으로 다시 만들 수 있다.

## 완료조건 판정

- [x] 공간감 배경(CSS 그라디언트만, 이미지·외부 에셋 없음)
- [x] 유리 패널: 약한 blur, 밝은 테두리, 부드러운 그림자. 텍스트 blur 없음
- [x] 본문·표는 불투명도 .93. 섹션·보조·읽기·막대 4단계 위계. blur 중첩 없음
- [x] 360–430px: 가로 스크롤·잘림·겹침 없음(기존 FAB 겹침 제외, 아래). 탭 44px 이상. safe area 기존 유지
- [x] 고정 배경 없음. blur는 화면당 10개 이하이고 휴대폰에서는 반경을 줄임
- [x] backdrop-filter 미지원·투명도 감소 → 불투명
- [x] 다크 모드·데이터·버튼 동작 유지
- [ ] 실기기 iOS Safari 스크롤 확인(미수행, 헤드리스 Chrome 에뮬레이션만)

## 가정

- 기준은 배포 소스(`codex/mobile-deploy`)다. `main`은 이 브랜치와 갈라져 있다(재설계 문서 위주).
- "이번 주" 복숭아 배너(UX-23 밤 배너와 짝)는 그대로 두었다.

## 잔여 위험

- **효과 강도:** 일부러 은은하게 맞췄다. 유리 질감은 배경이 밝은 첫 화면에서 가장 잘 보이고, 스크롤 아래쪽은 바닥 톤 단색이다. 더 진하게 원하면 `--v2-room`의 알파값과 `--v2-glass` 불투명도만 조정하면 된다.
- **성능:** backdrop-filter는 GPU 비용이 있다. 범위를 제한했지만 저사양 기기 실측은 하지 않았다.
- **기존 문제(변경 전과 동일):** 360px 홈 첫 화면에서 떠 있는 "New task" 버튼이 Needs Attention의 "Archive" 링크를 가린다. 스크롤하면 버튼이 접힌다.
- **롤백:** 이 브랜치의 커밋을 revert하면 된다.

## Codex 공통 파일 충돌 가능 지점

- `app/layout.tsx` PAINT_BOOT, theme-color, 시작 화면은 light를 `#F4F3EF`로 하드코딩한다. 이번 변경은 문서 배경을 그대로 두어 색 이음새를 유지했다. 시작 화면을 방의 벽색(#F6F3EE 부근)에 맞추려면 Codex가 세 곳을 함께 바꿔야 한다. 이번 작업에서는 수정하지 않았다.
- `ux18`·`ux19`·`ux20`의 시작 화면 색 기대값(`rgb(242, 242, 239)`)은 이미 실제(`244, 243, 239`)와 다르다. 기준선에서도 실패한다.
- `theme-light.css`, `settings.css` 외 공통 CSS(`v2.css`)는 건드리지 않았다.

## 외부 영향과 승인

- 외부 발송·공개·비용·삭제: 없음
- 비밀값: 사용·저장 없음(합성 키만)
- 필요한 승인: 배포할 때

## 통합 방법 (Codex)

1. `git log 70d7852..claude/UX-25-light-glass`로 커밋을 확인한다.
2. `codex/mobile-deploy`에 cherry-pick 또는 merge한다. 충돌 예상 파일은 `theme-light.css`(밝은 모드 전용)다.
3. `pnpm build` 후 `node tests/ux25-light-glass.browser.mjs after`를 실행한다. 캡처 69장이 생기므로 커밋 전에 정리한다.
4. 사용자 승인 후 배포한다.
