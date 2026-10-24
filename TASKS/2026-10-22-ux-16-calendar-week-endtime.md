# TASK — UX-16 Calendar: compact month titles on the live source, week title previews, new-event end time (frontend)

## 상태

- 상태: Review — 구현·검증 완료(2026-10-22). 결과: `docs/results/UX-16-calendar-week-endtime.md`.
- 담당: Claude Code (frontend). 기준: `origin/codex/mobile-deploy` d220b32. 브랜치/worktree: `claude/UX-16-calendar-week-endtime`, `../yongju-os-claude-ux16`.
- UX-13(`claude/UX-13-calendar-month-text` 460f6ed)은 배포 브랜치에 통합되지 않아 이 브랜치에 cherry-pick(9beff06)했다.

## 요청 (사용자, 2026-10-22)

1. Monthly 칸의 일정 글자가 커서 내용을 알아보기 어렵다 → 줄인다(UX-13 반영).
2. Weekly도 Monthly처럼 날짜 아래에 일정이 조금 보이게 한다. Google Calendar와 LAM Research 모두, 같은 작은 글자 크기.
3. 일정 추가 시 Start를 정하면 End가 자동으로 Start + 1시간이 된다.

## 범위

- `calendar-view.tsx`(주간 날짜 줄 미리보기), `calendar.css`, `event-editor.tsx`(새 일정만 End 자동). server·API·schema·auth 변경 없음.
- 기존 일정 편집은 End를 자동으로 바꾸지 않는다(편집 ETag·변경 필드 보존 계약 유지).

## 설계 검토

- Pass (Claude): 표시·폼 상태만 변경, 저장 payload 계약 동일, 접근성 이름에 전체 제목 유지, 가로 넘침 없음.
