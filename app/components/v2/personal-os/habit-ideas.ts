/** Starter habit ideas, shared by the onboarding and the habit challenge set-up (new-project-flow). */
// Starter habits by what the person wants to change (2026-11-25, user: "more basic data so a first-timer can start at
// once"). Small, concrete and checkable in a day; the item icon follows the words (item-icon.tsx).
export const FOCUS: Array<{ key: string; label: string; habits: string[] }> = [
  { key: "body", label: "몸", habits: ["아침 물 한 잔", "10분 걷기", "스트레칭", "계단 오르기", "채소 챙기기", "일찍 잠들기"] },
  { key: "mind", label: "마음", habits: ["감사 한 줄", "5분 명상", "한 줄 일기", "폰 없이 30분", "천천히 산책", "나 칭찬하기"] },
  { key: "learn", label: "배움", habits: ["책 10쪽 읽기", "단어 10개", "강의 하나", "배운 것 정리", "글 한 문단", "뉴스 한 편"] },
  { key: "life", label: "생활", habits: ["일찍 일어나기", "이불 정리", "책상 정리", "지출 기록", "내일 계획 적기", "손톱 안 물기"] },
];
export const HABIT_MAX = 5, HABIT_LEN = 40;
