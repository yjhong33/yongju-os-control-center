// Only task content explicitly supplied by the user. No reflection/decision answers.
// Friends' build: nobody starts with the owner's tasks.
import "../app-edition.mjs";
export const INITIAL_TASKS = Object.freeze(__APP_EDITION__ === "friends" ? [] : [
  { key: 'business-plan', title: '자동 말림 포장재 사업계획서 최종 완성', dueDate: '2026-11-06', priority: true, priorityLevel: 'critical' },
  { key: 'personal-os', title: 'Personal OS 관리 시스템 구축' },
  { key: 'cleaning', title: '주 1회 방·화장실·침구 청소', dueDate: '2026-11-06', recurrence: { frequency: 'weekly', interval: 1, weekdays: [5] } },
  { key: 'daily-todos', title: '매일 일정 관련 투두 처리', dueDate: '2026-11-06', recurrence: { frequency: 'daily', interval: 1 } },
  { key: 'phone', title: '스마트폰 앱 정리 및 홈 화면 변경' },
  { key: 'plaud', title: 'PLAUD 구매 및 환불 여부 결정' },
  { key: 'spending', title: '불필요한 소비 최소화' },
  { key: 'identity', title: '정체성 및 주요 의사결정 탐색' },
]);

export function initialTaskStatements({ stmt, userId, projectId, at }) {
  const version = 'personal-os-user-initial-v1';
  const statements = [];
  for (const input of INITIAL_TASKS) {
    const id = `${projectId}:${input.key}`;
    const ruleId = `${id}:rule`;
    const task = { id, title: input.title, status: 'open', dueDate: input.dueDate ?? null, priority: input.priority ?? false, source: '30일 실험', completedOn: null,
      ...(input.priorityLevel ? { priorityLevel: input.priorityLevel } : {}), ...(input.recurrence ? { recurrenceId: ruleId } : {}) };
    statements.push(stmt(`INSERT INTO personal_os_tasks (user_id, id, project_id, data_json, created_at, updated_at)
      SELECT ?, ?, ?, ?, ?, ? WHERE NOT EXISTS (SELECT 1 FROM personal_os_seed_versions WHERE user_id = ? AND version = ?)
      AND NOT EXISTS (SELECT 1 FROM personal_os_tasks WHERE user_id = ? AND id = ?)`, userId, id, projectId, JSON.stringify(task), at, at, userId, version, userId, id));
    if (input.recurrence) {
      const rule = { id: ruleId, projectId, title: input.title, priority: false, startDate: '2026-11-06', active: true, ...input.recurrence };
      statements.push(stmt(`INSERT INTO personal_os_recurrences (user_id, id, project_id, data_json, created_at, updated_at)
        SELECT ?, ?, ?, ?, ?, ? WHERE NOT EXISTS (SELECT 1 FROM personal_os_seed_versions WHERE user_id = ? AND version = ?)
        AND NOT EXISTS (SELECT 1 FROM personal_os_recurrences WHERE user_id = ? AND id = ?)`, userId, ruleId, projectId, JSON.stringify(rule), at, at, userId, version, userId, ruleId));
      statements.push(stmt(`INSERT INTO personal_os_occurrences (user_id, rule_id, occurrence_date, task_id, created_at)
        SELECT ?, ?, ?, ?, ? WHERE NOT EXISTS (SELECT 1 FROM personal_os_seed_versions WHERE user_id = ? AND version = ?)
        AND NOT EXISTS (SELECT 1 FROM personal_os_occurrences WHERE user_id = ? AND rule_id = ? AND occurrence_date = ?)`, userId, ruleId, '2026-11-06', id, at, userId, version, userId, ruleId, '2026-11-06'));
    }
  }
  statements.push(stmt('INSERT INTO personal_os_seed_versions (user_id, version, created_at) SELECT ?, ?, ? WHERE NOT EXISTS (SELECT 1 FROM personal_os_seed_versions WHERE user_id = ? AND version = ?)', userId, version, at, userId, version));
  return statements;
}
