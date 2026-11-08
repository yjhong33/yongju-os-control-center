import { EXPERIMENT, isIsoDate, recurrenceMatches, canonicalHabitState } from './model.mjs';

/** Extra operations share the same session and transactional UUID receipt as the base store. */
export function createExperimentExtensions({ stmt, one, rows, userId, project, recordDate, timestamp, mutate, bad, missing }) {
  const fields = (body, allowed) => { if (Object.keys(body).some(k => ![...allowed, 'clientMutationId'].includes(k))) bad(); };
  const title = value => { if (typeof value !== 'string' || !value.trim() || value.length > 300) bad(); return value.trim(); };
  const getRule = async id => { const row = await one('SELECT project_id AS projectId, data_json AS data FROM personal_os_recurrences WHERE user_id = ? AND id = ?', userId, id); if (!row) missing(); return { ...row, value: JSON.parse(row.data) }; };
  function ruleInput(body, before = {}) {
    fields(body, ['title', 'frequency', 'interval', 'weekdays', 'startDate', 'active', 'priority']);
    const value = { ...before, ...body }; delete value.clientMutationId;
    value.title = title(value.title);
    value.interval ??= 1; value.active ??= true; value.priority ??= false;
    if (!['daily', 'weekly'].includes(value.frequency) || !Number.isInteger(value.interval) || value.interval < 1 || value.interval > 365 || !isIsoDate(value.startDate) || typeof value.active !== 'boolean' || typeof value.priority !== 'boolean') bad();
    if (value.frequency === 'weekly') {
      if (!Array.isArray(value.weekdays) || !value.weekdays.length || value.weekdays.some(d => !Number.isInteger(d) || d < 0 || d > 6)) bad();
      value.weekdays = [...new Set(value.weekdays)].sort();
    } else delete value.weekdays;
    return value;
  }
  return {
    async recurrences(id) { await project(id); return (await rows('SELECT data_json AS data FROM personal_os_recurrences WHERE user_id = ? AND project_id = ? ORDER BY created_at, id', userId, id)).map(r => JSON.parse(r.data)); },
    createRecurrence(id, body) { return mutate(body, async () => {
      await project(id); const result = { ...ruleInput(body), id: crypto.randomUUID(), projectId: id }; const at = timestamp();
      return { result, statements: [stmt('INSERT INTO personal_os_recurrences (user_id, id, project_id, data_json, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)', userId, result.id, id, JSON.stringify(result), at, at)] };
    }); },
    updateRecurrence(id, body) { return mutate(body, async () => {
      const row = await getRule(id); const result = ruleInput(body, row.value);
      return { result, statements: [stmt('UPDATE personal_os_recurrences SET data_json = ?, updated_at = ? WHERE user_id = ? AND id = ?', JSON.stringify(result), timestamp(), userId, id)] };
    }); },
    materialize(id, body) { return mutate(body, async () => {
      fields(body, ['date']); const p = await project(id); recordDate(body.date, p);
      if (body.date < (p.start ?? EXPERIMENT.start) || body.date > (p.end ?? EXPERIMENT.end)) return { result: { date: body.date, materialized: true }, statements: [] };
      const rules = (await rows('SELECT id, data_json AS data FROM personal_os_recurrences WHERE user_id = ? AND project_id = ?', userId, id)).map(r => JSON.parse(r.data));
      const statements = [];
      for (const rule of rules.filter(r => recurrenceMatches(r, body.date))) {
        const taskId = `${rule.id}:${body.date}`; const at = timestamp();
        const task = { id: taskId, title: rule.title, status: 'open', dueDate: body.date, priority: rule.priority, source: '30일 실험 · 반복', completedOn: null, recurrenceId: rule.id };
        // Occurrence tombstones survive deletion: opening a date never recreates a deleted instance.
        statements.push(stmt(`INSERT INTO personal_os_tasks (user_id, id, project_id, data_json, created_at, updated_at)
          SELECT ?, ?, ?, ?, ?, ? WHERE NOT EXISTS (SELECT 1 FROM personal_os_occurrences WHERE user_id = ? AND rule_id = ? AND occurrence_date = ?)`, userId, taskId, id, JSON.stringify(task), at, at, userId, rule.id, body.date));
        statements.push(stmt(`INSERT INTO personal_os_occurrences (user_id, rule_id, occurrence_date, task_id, created_at)
          SELECT ?, ?, ?, ?, ? WHERE NOT EXISTS (SELECT 1 FROM personal_os_occurrences WHERE user_id = ? AND rule_id = ? AND occurrence_date = ?)`, userId, rule.id, body.date, taskId, at, userId, rule.id, body.date));
      }
      return { result: { date: body.date, materialized: true }, statements };
    }); },
    updateHabit(id, body) { return mutate(body, async () => {
      fields(body, ['name', 'slot', 'order']); const row = await one('SELECT data_json AS data FROM personal_os_habits WHERE user_id = ? AND id = ?', userId, id); if (!row) missing();
      const result = JSON.parse(row.data);
      if (Object.hasOwn(body, 'name')) { result.name = title(body.name); result.short = result.name; }
      if (Object.hasOwn(body, 'slot')) { if (!['morning', 'allday', 'evening'].includes(body.slot)) bad(); result.slot = body.slot; }
      if (Object.hasOwn(body, 'order')) { if (!Number.isInteger(body.order) || body.order < 0 || body.order > 1000) bad(); result.order = body.order; }
      return { result, statements: [stmt('UPDATE personal_os_habits SET data_json = ?, sort_order = ?, updated_at = ? WHERE user_id = ? AND id = ?', JSON.stringify(result), result.order, timestamp(), userId, id)] };
    }); },
    async habitRecords(id, from, to) {
      const p = await project(id); recordDate(from, p); recordDate(to, p); if (from > to) bad();
      return (await rows('SELECT id, habit_id AS habitId, log_date AS date, state, causes_json AS causes, created_at AS createdAt, updated_at AS updatedAt FROM personal_os_habit_logs WHERE user_id = ? AND project_id = ? AND log_date BETWEEN ? AND ? ORDER BY log_date, habit_id', userId, id, from, to)).map(r => ({ ...r, state: canonicalHabitState(r.state), causes: JSON.parse(r.causes) }));
    },
  };
}
