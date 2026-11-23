아래를 Claude Code에 그대로 붙여 넣으세요. (이 폴더를 Curlio 저장소의 `docs/onboarding/`에 복사한 뒤)

---

`docs/onboarding/HANDOFF.md`와 `docs/onboarding/design/*.dc.html`을 읽고 Curlio 온보딩을 구현해줘.

진행 순서:
1. 먼저 코드는 쓰지 말고, 현재 저장소 구조(라우팅, 인증, D1/Drizzle 스키마, 스타일링 방식)를 파악한 뒤 구현 계획을 보여줘. 기존 인증/스키마와 충돌하는 부분이 있으면 표시해줘.
2. 내가 계획을 승인하면 UI부터 구현해: `/onboarding` 단일 라우트, step 상태머신, `ForestBackground`, 6개 스텝 컴포넌트. OAuth는 우선 mock 함수로 두고 화면 흐름만 완성.
3. 폰트는 next/font/google로 Noto Serif KR, Noto Sans KR, Cormorant Garamond(italic), Fraunces를 로드하고 HANDOFF의 토큰을 CSS 변수로 정의해.
4. 그다음 Google OAuth(incremental scope), `sub` 기준 users/integrations 스키마 마이그레이션, 재방문 시 온보딩 생략 로직을 구현해.
5. 각 단계마다 테스트를 추가하고, 마지막에 HANDOFF의 Definition of Done 체크리스트로 무엇을 검증했고 무엇이 남았는지 보고해.

규칙:
- `.dc.html`은 디자인 툴 포맷이니 그대로 복사하지 말고 수치·SVG·문구만 참고해.
- 기존 기능과 데이터를 깨지 마. 마이그레이션은 되돌릴 수 있게.
- 운영 배포는 내 승인 없이 하지 마.
