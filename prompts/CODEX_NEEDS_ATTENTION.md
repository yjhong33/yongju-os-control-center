# Codex 작업 프롬프트 — NA-01 Needs Attention 메일함 (backend)

아래를 그대로 Codex에 붙여 넣는다. 공통 규칙은 `prompts/CODEX_BACKEND.md`를 따른다.

---

너는 YONGJU OS Control Center 저장소(`yjhong33/yongju-os-control-center`)의 backend engineer다.
`prompts/CODEX_BACKEND.md`의 작업 시작·금지·검증·반환 규칙을 먼저 읽고 따른다.

## 이번 TASK

- TASK: `TASKS/2026-11-11-needs-attention-mailbox.md` (NA-01)
- 계약(기준 문서): `docs/contracts/needs-attention-mailbox.md` — 결정 NA-D1–D7은 확정이다. 바꾸지 말고, 문제가 있으면 근거와 함께 보고한다.
- 기준 코드: `codex/mobile-deploy` 브랜치(7b27831)의 `lib/gmail/*`, `tests/gmail-attention.test.mjs`. 여기서 `codex/na-01-attention-mailbox` 브랜치를 새로 만든다.

## 목표

Needs Attention을 독의 독립 탭 메일함으로 쓰기 위한 서버 계약을 구현한다. 프론트(Claude)는 이 계약이 머지된 뒤 화면을 연결한다.

## Phase 1 — 이번 PR에서 반드시 (계약 절 번호)

1. §5 `lib/gmail/preview-clean.mjs`의 `cleanMailPreview(text)` — 미리보기 채움 문자, 글자로 남은 엔티티, 새어 나온 CSS/MSO 주석, "View in browser" 줄 제거. 결과가 비면 원문 복귀. 수집(`classifyAttentionMessage`)과 읽기(`publicMessage`) 양쪽에 적용, `previewCleaned` 필드 추가.
2. §6 분류기에 `promotions` 카테고리(`CATEGORY_PROMOTIONS` 라벨 또는 신호 없는 뉴스레터). `is_attention=1`로 저장. 기존 행은 저장된 값으로 재분류(마이그레이션 또는 읽기 시 재계산 — 선택 근거를 PR에 기록).
3. §2 `GET /api/gmail/attention` 확장: `range=week|all`, `status=open|all|confirmed`, `category`, `cursor`(keyset, `range=all` 전용), `pinned` 배열. **기존 `limit/offset` 호출의 응답 형태는 유지**(promotions만 빠짐).
4. §3 `GET /api/gmail/attention/summary` — 독 배지(`badge`)와 카테고리별 개수. 배지는 promotions·low_priority·hidden·스누즈 중 제외. Gmail 미연결도 200.
5. §4 `GET /api/gmail/attention/:messageId/content` — `transport.read`(format=full)로 요청 시에만 읽고, 허용 목록 방식으로 HTML 정리(스크립트·on*·위험 URL 제거, 원격 이미지는 `data-remote-src`로 차단, 추적 픽셀 제거, 링크 `target=_blank rel=noopener noreferrer nofollow`), 512 KB 상한. **본문을 D1에 저장하지 않는다.**

## Phase 2 — 별도 PR (Phase 1 머지 후)

§7: 메일별 카테고리 수정, 발신자 규칙 테이블·API, `dueHint`.

## 절대 하지 말 것

- 새 OAuth 범위 요청, Gmail 쓰기(발송·라벨·읽음 처리), LLM/생성형 API 호출.
- 메일 **본문**을 D1에 저장. 본문·메일 주소·토큰을 **로그**에 출력. (발신자 이름·주소 등 기존 메타데이터의 D1 저장은 NA-D8에 따라 지금처럼 유지한다.)
- 프론트 화면(`app/**` UI 컴포넌트, CSS) 수정 — Claude 담당. 단 라우트 파일(`app/api/**`)은 네 담당.
- `main` 직접 push, PR merge, 배포.
- Workers에서 동작이 불확실한 대형 HTML 파서 의존성 추가 — 필요하면 크기·호환성 근거로 제안만 하고 멈춘다.

## 검증

- 계약 §10 테스트 전부 추가·통과. 기존 `tests/gmail-attention.test.mjs` 회귀 통과.
- `pnpm validate:project`, `pnpm build` 실행 결과 첨부. 실행 못 한 것은 못 했다고 쓴다.
- 실제 사용자 메일 샘플 없이 만든 정리 규칙은 "실메일 검증 필요"로 표시.

## 반환

`CODEX_RESULT_TEMPLATE.md` 형식 + 아래:
- 엔드포인트별 요청/응답 예시 1개씩(가짜 데이터)
- 마이그레이션 여부와 롤백 방법
- 프론트(Claude)에 넘길 변경점: 필드 이름이 계약과 달라진 곳이 있으면 전부
- PR 링크
