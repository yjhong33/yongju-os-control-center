# TASK — UX-13 Calendar month cell text density (frontend)

## 상태

- 상태: Review — 구현·검증 완료(2026-10-22), Codex 통합 대기. 결과: `docs/results/UX-13-calendar-month-text.md`.
- 담당: Claude Code (frontend·디자인).
- 기준: `origin/codex/mobile-deploy` 1de3f54 (UX-12 통합본)
- 브랜치/worktree: `claude/UX-13-calendar-month-text`, `../yongju-os-claude-ux13`

## 1. 목표

Calendar Month 보기의 날짜 칸 세부 제목 글자를 줄여 제목이 더 많이 보이게 한다.

## 2. 범위

- `app/components/v2/calendar/calendar.css`만 변경(표시). 데이터·API·route·schema 변경 없음.
- 모바일: 10px, 제목당 최대 2줄 + 말줄임. 데스크톱(≥1024px): 11px, 1줄 + 말줄임. 칸당 제목 수(1/2/2/3)와 "+N"은 그대로.
- 12px 최소 글자 규칙의 예외는 aria-hidden 월간 칸 미리보기 하나뿐(전체 제목은 날짜 칸 접근성 이름과 Day 보기에 있음).

## 3. 검증

ux11(월간 칸 글자 크기·줄 수·말줄임·+N·가로 넘침), 영향 브라우저 테스트, strict 디자인 감사, validate, build, `git diff --check`.

## 4. 승인 경계

배포·`codex/mobile-deploy` push·merge 금지. server·schema·auth 변경 없음.
