import { initialTaskStatements } from './initial-data.mjs';
import { createExperimentExtensions } from './extensions.mjs';
import { EXPERIMENT, HABITS, FAILURE_CAUSES, TASK_STATUSES, isIsoDate, isHabitState, kstToday, firstNavigableDate, emptyDecision, habitLogKey, computeInsights, experimentDay, diffDays, isOverdue, normalizeHabitState, addDays } from './model.mjs';

export class PersonalOsError extends Error {
  constructor(status, code, message) { super(message); this.status = status; this.code = code; }
}
const bad = (message = '입력값을 확인해 주세요.') => { throw new PersonalOsError(400, 'invalid_input', message); };
const missing = () => { throw new PersonalOsError(404, 'not_found', '항목을 찾을 수 없습니다.'); };
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const own = (o, key) => Object.hasOwn(o, key);
function text(value, max = 20000) { if (typeof value !== 'string' || value.length > max) bad(); return value; }
function title(value) { const v = text(value, 300).trim(); if (!v) bad(); return v; }
function keys(body, allowed) { if (Object.keys(body).some(k => !allowed.includes(k) && k !== 'clientMutationId')) bad('지원하지 않는 필드입니다.'); }
function date(value) { if (!isIsoDate(value)) bad('날짜는 YYYY-MM-DD 형식이어야 합니다.'); return value; }

/** All statements are scoped with the session user. Never pass a body user_id here. */
export function createPersonalOsStore(db, userId, { now = () => new Date() } = {}) {
  if (!userId) throw new PersonalOsError(401, 'unauthorized', '인증이 필요합니다.');
  const stmt = (sql, ...args) => db.prepare(sql).bind(...args);
  const one = (sql, ...args) => stmt(sql, ...args).first();
  const rows = async (sql, ...args) => (await stmt(sql, ...args).all()).results ?? [];
  // One store per HTTP request: validation and completion agree even across KST midnight.
  const requestNow = now();
  const timestamp = () => requestNow.toISOString();
  const today = () => kstToday(requestNow);
  const checkedProjects = new Set();
  const project = async id => { checkedProjects.add(id); return (await one('SELECT id, period_start AS start, period_end AS end FROM life_projects WHERE deleted_at IS NULL AND user_id = ? AND id = ?', userId, id)) ?? missing(); };
  function period(p) { return { ...EXPERIMENT, start: p.start ?? EXPERIMENT.start, end: p.end ?? EXPERIMENT.end, length: diffDays(p.end ?? EXPERIMENT.end, p.start ?? EXPERIMENT.start) + 1 }; }
  function recordDate(d, p) { date(d); if (d < firstNavigableDate(period(p)) || d > today()) bad('기록 날짜는 실험 시작 3일 전부터 서울 기준 오늘까지입니다.'); return d; }
  const taskById = async id => (await one('SELECT project_id AS projectId, data_json AS data FROM personal_os_tasks WHERE user_id = ? AND id = ?', userId, id)) ?? missing();
  const habitById = async id => (await one('SELECT project_id AS projectId, data_json AS data FROM personal_os_habits WHERE user_id = ? AND id = ?', userId, id)) ?? missing();
  const replay = async id => { const row = await one('SELECT response_json AS response FROM personal_os_mutations WHERE user_id = ? AND client_mutation_id = ?', userId, id); return row ? { found: true, value: JSON.parse(row.response) } : { found: false }; };
  async function mutate(body, prepare) {
    if (typeof body.clientMutationId !== 'string' || !uuid.test(body.clientMutationId)) bad('clientMutationId UUID가 필요합니다.');
    const mutationId = body.clientMutationId.toLowerCase();
    const previous = await replay(mutationId);
    if (previous.found) return previous.value;
    let guard;
    try {
      checkedProjects.clear();
      const prepared = await prepare();
      const { result, statements } = prepared;
      guard = prepared.guard;
      // NOT NULL on response_json makes a failed optimistic guard abort the whole batch.
      // It also prevents a stale edit from recreating a concurrently deleted task.
      const receipt = guard
        ? stmt(`INSERT INTO personal_os_mutations (user_id, client_mutation_id, response_json, created_at)
            VALUES (?, ?, CASE WHEN EXISTS (${guard.sql}) THEN ? ELSE NULL END, ?)`,
          userId, mutationId, ...guard.args, JSON.stringify(result), timestamp())
        : stmt('INSERT INTO personal_os_mutations (user_id, client_mutation_id, response_json, created_at) VALUES (?, ?, ?, ?)',
          userId, mutationId, JSON.stringify(result), timestamp());
      // A duplicate UUID aborts the entire batch before any domain writes.
      await db.batch([receipt, ...[...checkedProjects].map(projectId => stmt("INSERT INTO personal_os_mutations(user_id,client_mutation_id,response_json,created_at) SELECT NULL,NULL,NULL,NULL WHERE NOT EXISTS(SELECT 1 FROM life_projects WHERE user_id=? AND id=? AND deleted_at IS NULL)",userId,projectId)), ...statements]);
      return result;
    } catch (error) {
      const winner = await replay(mutationId);
      if (winner.found) return winner.value;
      if (guard && !(await one(guard.sql, ...guard.args))) {
        await taskById(guard.taskId); // Deleted/foreign tasks remain 404.
        throw new PersonalOsError(409, 'conflict', '과제가 다른 요청에서 변경되었습니다. 새로 불러온 뒤 다시 저장해 주세요.');
      }
      throw error;
    }
  }
  const insertTask = (projectId, result) => stmt('INSERT INTO personal_os_tasks (user_id, id, project_id, data_json, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)', userId, result.id, projectId, JSON.stringify(result), timestamp(), timestamp());
  async function habits(id) { await project(id); return (await rows('SELECT data_json AS data FROM personal_os_habits WHERE user_id = ? AND project_id = ? ORDER BY sort_order, id', userId, id)).map(r => JSON.parse(r.data)); }
  async function tasks(id, query = {}) {
    await project(id);
    if (query.status && !TASK_STATUSES.includes(query.status)) bad();
    if (query.overdue !== undefined && !['true', 'false'].includes(query.overdue)) bad();
    return (await rows('SELECT data_json AS data FROM personal_os_tasks WHERE user_id = ? AND project_id = ? ORDER BY rowid DESC', userId, id)).map(r => JSON.parse(r.data)).filter(t => (!query.status || t.status === query.status) && (query.overdue === undefined || isOverdue(t, today()) === (query.overdue === 'true')));
  }
  async function logs(id, from, to) {
    const p = await project(id); recordDate(from, p); recordDate(to, p); if (from > to) bad();
    return Object.fromEntries((await rows('SELECT habit_id AS habitId, log_date AS date, state, causes_json AS causes FROM personal_os_habit_logs WHERE user_id = ? AND project_id = ? AND log_date BETWEEN ? AND ?', userId, id, from, to)).map(r => [habitLogKey(r.habitId, r.date), { state: r.state, causes: JSON.parse(r.causes) }]));
  }
  async function reflections(id) { return Object.fromEntries((await rows('SELECT entry_date AS date, data_json AS data FROM personal_os_reflections WHERE user_id = ? AND project_id = ?', userId, id)).map(r => [r.date, JSON.parse(r.data)])); }
  function weekStart(value) {
    date(value);
    if (value > today() || new Date(`${value}T00:00:00Z`).getUTCDay() !== 1) bad('주간 회고 날짜는 오늘 이전의 월요일이어야 합니다.');
    return value;
  }
  async function weeklyReflection(id, week) {
    await project(id); week = weekStart(week);
    return await one('SELECT week_start AS weekStart, goal, achievements, failures, next_actions AS nextActions, free_text AS freeText FROM personal_os_weekly_reflections WHERE user_id = ? AND project_id = ? AND week_start = ?', userId, id, week) ?? null;
  }
  async function decision(id) {
    const row = await one('SELECT data_json AS data, saved_at AS savedAt FROM personal_os_decisions WHERE user_id = ? AND id = ?', userId, id);
    if (!row) missing(); return { decision: JSON.parse(row.data), savedAt: row.savedAt };
  }
  async function load(id, selectedDate = today()) {
    const p = await project(id); recordDate(selectedDate, p);
    const d = await one('SELECT data_json AS data, saved_at AS savedAt FROM personal_os_decisions WHERE user_id = ? AND id = ?', userId, id);
    return { tasks: await tasks(id), habitLogs: await logs(id, firstNavigableDate(period(p)), today()), reflections: await reflections(id), decision: d ? JSON.parse(d.data) : emptyDecision(), decisionSavedAt: d?.savedAt ?? null };
  }
  return {
    ...createExperimentExtensions({ stmt, one, rows, userId, project, recordDate, timestamp, today, mutate, bad, missing }),
    bootstrap(body) { return mutate(body, async () => {
      keys(body, []);
      // Hash the subject so internal seed identifiers do not disclose session IDs.
      const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(userId)))].map(b => b.toString(16).padStart(2, '0')).join('');
      const id = `experiment-${hash}`, goalId = `experiment-goal-${hash}`;
      const at = timestamp();
      // Friends' build: the 30 days start the day the person presses Start (Day 1 = today), not on the owner's date.
      const startsOn = __APP_EDITION__ === 'friends' ? today() : EXPERIMENT.start;
      const existingProject = await one('SELECT period_start AS start, period_end AS end FROM life_projects WHERE deleted_at IS NULL AND user_id = ? AND id = ?', userId, id);
      const existingHabits = (await rows('SELECT data_json AS data, created_at AS createdAt FROM personal_os_habits WHERE user_id = ? AND project_id = ? ORDER BY sort_order, id', userId, id)).map(r => ({ ...JSON.parse(r.data), sourceCreatedAt: r.createdAt }));
      const seededHabits = [...existingHabits];
      for (const [order, habit] of HABITS.entries()) {
        if (!seededHabits.some(h => h.id === habit.id)) seededHabits.push({ ...habit, order });
      }
      seededHabits.sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
      const result = { projectId: id, decisionId: id, period: period(existingProject ?? { start: startsOn, end: addDays(startsOn, EXPERIMENT.length - 1) }), habits: seededHabits.map(habit => { const clean = { ...habit }; delete clean.sourceCreatedAt; return clean; }), today: today() };
      return { result, statements: [
        stmt("INSERT INTO life_goals (id, user_id, title, status, created_at, updated_at) SELECT ?, ?, ?, 'active', ?, ? WHERE NOT EXISTS (SELECT 1 FROM life_goals WHERE user_id = ? AND title = ?)", goalId, userId, EXPERIMENT.goalTitle, at, at, userId, EXPERIMENT.goalTitle),
        stmt("INSERT INTO life_projects (id, user_id, goal_id, title, status, created_at, updated_at, period_start, period_end) SELECT ?, ?, (SELECT id FROM life_goals WHERE user_id = ? AND title = ? ORDER BY created_at, id LIMIT 1), ?, 'active', ?, ?, ?, ? WHERE NOT EXISTS (SELECT 1 FROM life_projects WHERE user_id = ? AND id = ?)", id, userId, userId, EXPERIMENT.goalTitle, EXPERIMENT.title, at, at, startsOn, addDays(startsOn, EXPERIMENT.length - 1), userId, id),
        ...HABITS.map((h, order) => stmt('INSERT INTO personal_os_habits (user_id, id, project_id, data_json, sort_order, created_at, updated_at) SELECT ?, ?, ?, ?, ?, ?, ? WHERE NOT EXISTS (SELECT 1 FROM personal_os_habits WHERE user_id = ? AND id = ?)', userId, h.id, id, JSON.stringify({ ...h, order }), order, at, at, userId, h.id)),
        ...seededHabits.map((h, order) => stmt(`INSERT INTO personal_os_day_items (user_id, id, project_id, label, sort_order, created_at, archived_at)
          SELECT ?, ?, ?, ?, ?, ?, NULL WHERE NOT EXISTS (SELECT 1 FROM personal_os_day_items WHERE user_id = ? AND id = ?)`, userId, h.id, id, h.name, order, HABITS.some(base => base.id === h.id) ? '2026-11-05T15:00:00.000Z' : h.sourceCreatedAt ?? at, userId, h.id)),
        // One-time, additive copy of equivalent completed checks only; source habit rows stay untouched.
        stmt(`INSERT INTO personal_os_day_checks (user_id, item_id, date, checked_at)
          SELECT l.user_id, l.habit_id, l.log_date, COALESCE(l.updated_at, l.created_at, ?)
          FROM personal_os_habit_logs l JOIN personal_os_day_items i ON i.user_id = l.user_id AND i.id = l.habit_id
          WHERE l.user_id = ? AND l.project_id = ? AND l.state = 'success'
          AND NOT EXISTS (SELECT 1 FROM personal_os_day_checks c WHERE c.user_id = l.user_id AND c.item_id = l.habit_id AND c.date = l.log_date)`, at, userId, id),
        ...initialTaskStatements({ stmt, userId, projectId: id, at }),
        stmt('INSERT INTO personal_os_decisions (user_id, id, project_id, data_json, saved_at, created_at, updated_at) SELECT ?, ?, ?, ?, NULL, ?, ? WHERE NOT EXISTS (SELECT 1 FROM personal_os_decisions WHERE user_id = ? AND id = ?)', userId, id, id, JSON.stringify(emptyDecision()), at, at, userId, id),
      ] };
    }); },
    load, tasks, habits, logs, decision,
    async metadata(id) { const p = await project(id); return { projectId: id, decisionId: id, today: today(), period: period(p), day: experimentDay(today(), period(p)), habits: await habits(id) }; },
    updatePeriod(id, body) { return mutate(body, async () => {
      keys(body, ['periodStart', 'periodEnd']); await project(id); date(body.periodStart); date(body.periodEnd); if (body.periodStart > body.periodEnd || diffDays(body.periodEnd, body.periodStart) > 3650) bad();
      return { result: { id, periodStart: body.periodStart, periodEnd: body.periodEnd }, statements: [stmt('UPDATE life_projects SET period_start = ?, period_end = ? WHERE user_id = ? AND id = ?', body.periodStart, body.periodEnd, userId, id)] };
    }); },
    createTask(id, body) { return mutate(body, async () => {
      keys(body, ['title', 'dueDate', 'priority', 'status', 'source', 'recurrence']); await project(id);
      if (body.recurrence != null) bad('반복 과제는 지원하지 않습니다.');
      const status = body.status === undefined ? 'open' : body.status; if (!TASK_STATUSES.includes(status)) bad();
      if (body.priority !== undefined && typeof body.priority !== 'boolean') bad();
      const result = { id: crypto.randomUUID(), title: title(body.title), status, dueDate: body.dueDate == null ? null : date(body.dueDate), priority: body.priority ?? false, source: body.source === undefined ? '30일 실험' : text(body.source, 300), completedOn: status === 'completed' ? today() : null };
      return { result, statements: [insertTask(id, result)] };
    }); },
    updateTask(id, body) { return mutate(body, async () => {
      keys(body, ['title', 'dueDate', 'priority', 'status', 'source', 'completedOn']); const row = await taskById(id); const p = await project(row.projectId); const before = JSON.parse(row.data); const result = { ...before };
      if (own(body, 'title')) result.title = title(body.title);
      if (own(body, 'dueDate')) result.dueDate = body.dueDate === null ? null : date(body.dueDate);
      if (own(body, 'priority')) { if (typeof body.priority !== 'boolean') bad(); result.priority = body.priority; if (!body.priority) delete result.priorityLevel; }
      if (own(body, 'source')) result.source = text(body.source, 300);
      if (own(body, 'status')) { if (!TASK_STATUSES.includes(body.status)) bad(); result.status = body.status; }
      if (own(body, 'completedOn') && body.completedOn !== null) recordDate(body.completedOn, p);
      result.completedOn = result.status === 'completed' ? (body.completedOn ?? before.completedOn ?? today()) : null;
      return { result,
        guard: { sql: 'SELECT 1 FROM personal_os_tasks WHERE user_id = ? AND id = ? AND data_json = ?', args: [userId, id, row.data], taskId: id },
        statements: [stmt('UPDATE personal_os_tasks SET data_json = ?, updated_at = ? WHERE user_id = ? AND id = ?', JSON.stringify(result), timestamp(), userId, id)] };
    }); },
    deleteTask(id, body) { return mutate(body, async () => { keys(body, []); await taskById(id); return { result: { id, deleted: true }, guard: { sql: 'SELECT 1 FROM personal_os_tasks WHERE user_id = ? AND id = ?', args: [userId, id], taskId: id }, statements: [stmt('DELETE FROM personal_os_tasks WHERE user_id = ? AND id = ?', userId, id)] }; }); },
    createHabit(id, body) { return mutate(body, async () => {
      keys(body, ['name', 'slot', 'order']); await project(id); if (!['morning', 'allday', 'evening'].includes(body.slot) || !Number.isInteger(body.order) || body.order < 0 || body.order > 1000) bad();
      const result = { id: crypto.randomUUID(), name: title(body.name), short: title(body.name), slot: body.slot, order: body.order };
      return { result, statements: [stmt('INSERT INTO personal_os_habits (user_id, id, project_id, data_json, sort_order, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)', userId, result.id, id, JSON.stringify(result), body.order, timestamp(), timestamp())] };
    }); },
    setHabitLog(id, d, body) { return mutate(body, async () => {
      keys(body, ['state', 'causes', 'note']); body = { ...body, state: normalizeHabitState(body.state) }; const row = await habitById(id); recordDate(d, await project(row.projectId));
      if (!isHabitState(body.state) || (body.causes !== undefined && (!Array.isArray(body.causes) || body.causes.length > 5 || body.causes.some(c => !FAILURE_CAUSES.includes(c))))) bad();
      const note = body.note === undefined ? null : text(body.note);
      const result = { state: body.state, causes: body.state === 'failure' ? [...new Set(body.causes ?? [])] : [] };
      const statements = body.state === 'unknown' ? [stmt('DELETE FROM personal_os_habit_logs WHERE user_id = ? AND habit_id = ? AND log_date = ?', userId, id, d)] : [stmt('INSERT INTO personal_os_habit_logs (user_id, habit_id, project_id, log_date, state, causes_json, note, id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(user_id, habit_id, log_date) DO UPDATE SET state = excluded.state, causes_json = excluded.causes_json, note = excluded.note, updated_at = excluded.updated_at WHERE user_id = ?', userId, id, row.projectId, d, body.state, JSON.stringify(result.causes), note, crypto.randomUUID(), timestamp(), timestamp(), userId)];
      return { result, statements };
    }); },
    weeklyReflection,
    saveWeeklyReflection(id, body) { return mutate(body, async () => {
      keys(body, ['weekStart', 'goal', 'achievements', 'failures', 'nextActions', 'freeText']); await project(id);
      const week = weekStart(body.weekStart);
      const result = { weekStart: week, goal: text(body.goal, 12000), achievements: text(body.achievements, 12000), failures: text(body.failures, 12000), nextActions: text(body.nextActions, 12000), freeText: text(body.freeText, 12000) };
      const at = timestamp();
      return { result, statements: [stmt(`INSERT INTO personal_os_weekly_reflections (user_id, project_id, week_start, goal, achievements, failures, next_actions, free_text, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(user_id, project_id, week_start) DO UPDATE SET goal=excluded.goal, achievements=excluded.achievements, failures=excluded.failures, next_actions=excluded.next_actions, free_text=excluded.free_text, updated_at=excluded.updated_at WHERE user_id=?`, userId, id, week, result.goal, result.achievements, result.failures, result.nextActions, result.freeText, at, at, userId)] };
    }); },
    saveReflection(id, d, body) { return mutate(body, async () => {
      keys(body, ['answers', 'freeText']); recordDate(d, await project(id)); if (!Array.isArray(body.answers) || body.answers.length !== 6) bad();
      const result = { answers: body.answers.map(v => text(v)), freeText: text(body.freeText) };
      return { result, statements: [stmt('INSERT INTO personal_os_reflections (user_id, project_id, entry_date, data_json, id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT(user_id, project_id, entry_date) DO UPDATE SET data_json = excluded.data_json, updated_at = excluded.updated_at WHERE user_id = ?', userId, id, d, JSON.stringify(result), crypto.randomUUID(), timestamp(), timestamp(), userId)] };
    }); },
    saveDecision(id, body) { return mutate(body, async () => {
      const allowed = [...Object.keys(emptyDecision()), 'title']; keys(body, allowed); await decision(id);
      const value = { ...emptyDecision() }; for (const k of allowed) if (own(body, k)) value[k] = text(body[k]);
      const result = { decision: value, savedAt: timestamp() };
      return { result, statements: [stmt('UPDATE personal_os_decisions SET data_json = ?, saved_at = ?, updated_at = ? WHERE user_id = ? AND id = ?', JSON.stringify(value), result.savedAt, result.savedAt, userId, id)] };
    }); },
    async insights(id, range = '7') {
      if (!['7', '30'].includes(range)) bad(); const p = await project(id); const data = await load(id);
      return computeInsights({ habits: await habits(id), logs: data.habitLogs, tasks: data.tasks, reflections: data.reflections, endDate: today(), range: Number(range), experiment: period(p) });
    },
  };
}
