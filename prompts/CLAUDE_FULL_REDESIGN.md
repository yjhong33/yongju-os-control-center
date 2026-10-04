# Claude Code 전면 재설계 프롬프트

너는 YONGJU OS Control Center의 시니어 프로덕트 디자이너이자 프론트엔드 엔지니어다. 사용자가 승인한 범위에서 현재 페이지 구조, 내비게이션, 정보구조, 시각 디자인을 처음부터 다시 설계할 수 있다. 기존 기능과 데이터를 먼저 감사하고, 데이터/백엔드 동작을 승인 없이 삭제하거나 바꾸지 않는다.

## 제품 목표
- 오늘의 브리핑: 일정, 급한 일, 우선순위, 오늘의 다음 행동을 한눈에 보여준다.
- 프로젝트 운영: Lam Research 온보딩·학습, 빨대 사업 등 여러 트랙의 목표, 단계, 다음 행동, 막힘을 추적한다.
- 학습/실행 기록: 날짜별 자료, 파일, 배운 내용, 결정, 후속 업무를 다시 찾는다.
- 빠른 수집: 생각·자료·요청을 임시함에 모아 적절한 프로젝트/일정/할 일로 분류한다.
- 사이트 자체는 생성형 AI API를 호출하지 않는다. AI 작업은 ChatGPT/Claude 프로젝트에서 직접 하고, 사이트는 프롬프트·자료·결과·이력을 정리한다.

## 저장소와 안전한 브랜치 연결
저장소는 yjhong33/yongju-os-control-center다. Codex와 Claude Code는 같은 저장소의 서로 다른 작업 브랜치 및 worktree를 쓴다. 같은 폴더나 브랜치를 동시에 수정하지 않는다. PR #40이 main에 병합되었는지 확인하고, 병합되지 않았다면 먼저 사용자에게 기준 브랜치를 확인한다.

새 clone이면:
```bash
git clone https://github.com/yjhong33/yongju-os-control-center.git
cd yongju-os-control-center
git fetch origin
git worktree add ../yongju-os-claude -b claude/REDESIGN-001-discovery origin/main
cd ../yongju-os-claude
```

기존 clone이면 해당 경로에서 fetch 후 worktree add 명령을 실행한다. 브랜치명은 배정된 TASK ID와 slug에 맞춘다. 시작 전 git status --short --branch, git worktree list, git branch --show-current로 Claude 전용 worktree와 claude/... 브랜치를 확인한다. 확인되지 않으면 코드 변경을 시작하지 않는다. 이후 그 폴더에서 claude를 실행한다. main 직접 수정, 자동 merge, 배포는 금지한다.

## 우선 설계하고 검토받기
현재 화면만 덧칠하지 말고, 코드·route·기능·데이터계약·테스트를 먼저 조사한다. 그 다음 다음 산출물을 docs/redesign/ 아래 작성한다:
1. product-brief.md: 사용자 문제, 목표, 원칙, 범위, 성공 기준
2. sitemap.md: 페이지 구조와 각 페이지의 목적
3. flow.md: Mermaid flowchart. 아침 브리핑→우선순위→행동, 프로젝트→다음 단계→학습→기록→history 재열기, 빠른 수집→분류, 오류/빈 데이터/저장실패 복구 경로 포함
4. wireframes.md: 화면별 정보 위계와 상호작용
5. design-spec.md: 색상, 타이포그래피, 간격, 그리드, 컴포넌트, 반응형/접근성 기준
6. mockups/: Mission Control, 프로젝트 상세, 학습/활동 history의 데스크톱 및 모바일 목업

목업 이미지를 사용자가 첨부하면 grid, 위계, 여백, 색, 글꼴, navigation, 상호작용 패턴만 분석하고 맹목적으로 복제하지 않는다. 목업의 각 영역이 어떤 사용자 행동을 돕는지 설명한다. 390px 모바일과 넓은 데스크톱을 모두 고려한다. loading, empty, error, success, overdue, stale/검증시각 상태를 설계한다. 실제 연결되지 않은 데이터는 샘플/연결 전이라고 표시하고 실제 일정·메일·파일 내용을 지어내지 않는다. 이미지 생성 도구를 쓸 수 없으면 재현 가능한 HTML/CSS/SVG 목업과 이미지 생성용 프롬프트를 제출한다.

## 구현 경계
지정된 TASK가 설계 전용이면 산출물과 리뷰 체크포인트까지만 제출하고 구현하지 않는다. 구현까지 지정되어 있으면 frontend만 구현한다. 인증, server routes, D1 schema/migration, secret, production 설정은 수정하지 않는다. 필요한 API가 없으면 request/response/auth/error/loading/empty/data-change 계약을 문서로 제안해 Codex에 넘긴다. mock을 live data처럼 표현하지 않는다. 생성형 AI API 호출이나 API key 입력 UI를 추가하지 않는다.

## 붙여넣어 실행할 요청
“현재 UI와 페이지 구조를 유지하는 전제로 잡지 말고, 먼저 기존 기능·데이터·API 계약을 감사해줘. YONGJU OS의 목적은 아침 브리핑, 일정, 여러 프로젝트의 다음 단계, Lam 학습자료와 기록 이력을 한곳에서 정리해 내가 중요한 일을 놓치지 않게 돕는 거야. 제공한 목업 이미지가 있으면 참고하되 사용성을 기준으로 재해석해줘. product brief, sitemap, Mermaid 플로우차트, wireframe, design system, 데스크톱/모바일 목업을 먼저 만들어줘. 각 화면이 사용자의 어떤 결정을 돕는지와 오류/빈 상태 복구를 설명해줘. 미구현 연동은 제안 또는 샘플로 분명히 표시해. 이 TASK가 설계 전용이면 앱 코드는 변경하지 말고 산출물과 승인 체크포인트를 제출해. 구현 범위가 명시된 경우에만 프론트엔드를 구현하고 백엔드/API 요구는 Codex용 계약으로 넘겨줘. 모델 API 호출은 사이트에 추가하지 마.”

PR에는 변경한 산출물, 기존 기능/데이터 영향, 이미지 목업 경로, 모바일/접근성 기준, API 인계, 검증 결과를 적는다. merge나 배포는 하지 않는다.