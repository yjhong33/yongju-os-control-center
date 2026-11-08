const EXPERIMENT_ID = "first-30-days-2026-11";
const START_DATE = "2026-11-06";
const END_DATE = "2026-12-05";
const HABITS = [
  { id: "wake", name: "06:35 기상", slot: "morning", order: 0 },
  { id: "water", name: "기상 직후 물 마시기", slot: "morning", order: 1 },
  { id: "nails", name: "손톱 물어뜯지 않기", slot: "allday", order: 2 },
  { id: "no-lying", name: "퇴근 후 바로 눕지 않기", slot: "evening", order: 3 },
  { id: "exercise", name: "매일 운동하기", slot: "evening", order: 4 },
];
const DECISION_FIELDS = ["options", "hard", "gaveUp", "criteria", "process", "learned"];
const EMPTY_DECISION = { options: "", hard: "", gaveUp: "", criteria: "", process: "", learned: "", interpretation: "" };
const LIMIT = { title: 160, source: 160, reflection: 12000, cause: 80 };
const isoDate = (value) => typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) && (() => { const d = new Date(`${value}T00:00:00Z`); return d.toISOString().slice(0, 10) === value; })();
const changed = (result) => (result.meta?.changes ?? result.changes ?? 0) > 0;
const parseJson = (value, fallback) => { try { return JSON.parse(value); } catch { return fallback; } };

export function validatePersonalOsMutation(body, { today = kstDate(new Date()) } = {}) {
  const errors = {};
  if (!body || typeof body !== "object" || Array.isArray(body)) return { ok: false, errors: { body: "요청 내용을 확인해 주세요." } };
  const { operation } = body;
  if (!new Set(["habit.set", "habit.create", "habit.update", "task.create", "task.update", "task.delete", "task.instance.set", "reflection.save", "weekly_reflection.save", "decision.save", "experiment.link_project"]).has(operation)) errors.operation = "저장할 작업을 확인해 주세요.";
  if (typeof body.clientMutationId !== "string" || !/^[\w-]{8,100}$/.test(body.clientMutationId)) errors.clientMutationId = "요청 식별자를 확인해 주세요.";
  if (operation === "habit.set") {
    if (typeof body.habitId !== "string" || !/^[\w-]{1,100}$/.test(body.habitId)) errors.habitId = "습관을 찾지 못했습니다.";
    if (!isoDate(body.date) || body.date < START_DATE || body.date > END_DATE || body.date > today) errors.date = "실험 기간 안의 오늘 또는 지난 날짜를 선택해 주세요.";
    if (!["success", "failure", "not_applicable", "unknown"].includes(body.state)) errors.state = "습관 상태를 확인해 주세요.";
    if (body.causes !== undefined && (!Array.isArray(body.causes) || body.causes.length > 5 || body.causes.some((cause) => typeof cause !== "string" || cause.length > LIMIT.cause))) errors.causes = "실패 원인을 확인해 주세요.";
  }
  if (operation === "habit.create" || operation === "habit.update") {
    const value = operation === "habit.create" ? body.habit : body.patch;
    if (!value || typeof value !== "object" || Array.isArray(value)) errors.habit = "습관 내용을 확인해 주세요.";
    else {
      if (operation === "habit.create" || value.name !== undefined) if (typeof value.name !== "string" || !value.name.trim() || value.name.trim().length > 100) errors.name = "습관 이름을 확인해 주세요.";
      if (value.description !== undefined && value.description !== null && (typeof value.description !== "string" || value.description.length > 500)) errors.description = "설명을 확인해 주세요.";
      if (value.slot !== undefined && !["morning", "allday", "evening"].includes(value.slot)) errors.slot = "시간대를 확인해 주세요.";
      if (value.repeat !== undefined && !["daily", "weekday", "weekly"].includes(value.repeat)) errors.repeat = "반복 주기를 확인해 주세요.";
      if (value.active !== undefined && typeof value.active !== "boolean") errors.active = "활성 상태를 확인해 주세요.";
      if (value.projectId !== undefined && value.projectId !== null && typeof value.projectId !== "string") errors.projectId = "프로젝트를 확인해 주세요.";
    }
    if (operation === "habit.update" && (typeof body.id !== "string" || !body.id)) errors.id = "습관을 찾지 못했습니다.";
  }
  if (operation === "task.create" || operation === "task.update") {
    const value = operation === "task.create" ? body.task : body.patch;
    if (!value || typeof value !== "object" || Array.isArray(value)) errors.task = "과제 내용을 확인해 주세요.";
    else {
      if (operation === "task.create" || value.title !== undefined) if (typeof value.title !== "string" || !value.title.trim() || value.title.trim().length > LIMIT.title) errors.title = "과제 이름을 확인해 주세요.";
      if (value.dueDate !== undefined && value.dueDate !== null && !isoDate(value.dueDate)) errors.dueDate = "기한 날짜를 확인해 주세요.";
      if (value.status !== undefined && !["open", "completed", "on_hold"].includes(value.status)) errors.status = "과제 상태를 확인해 주세요.";
      if (value.repeat !== undefined && !["none", "daily", "weekday"].includes(value.repeat)) errors.repeat = "반복 규칙을 확인해 주세요.";
      if (value.source !== undefined && (typeof value.source !== "string" || value.source.length > LIMIT.source)) errors.source = "과제 출처를 확인해 주세요.";
      if (value.projectId !== undefined && value.projectId !== null && (typeof value.projectId !== "string" || value.projectId.length > 100)) errors.projectId = "연결할 프로젝트를 확인해 주세요.";
      if (value.priority !== undefined && typeof value.priority !== "boolean") errors.priority = "우선순위를 확인해 주세요.";
    }
    if (operation === "task.update" && (typeof body.id !== "string" || !body.id)) errors.id = "과제를 찾지 못했습니다.";
  }
  if (operation === "task.delete" && (typeof body.id !== "string" || !body.id)) errors.id = "과제를 찾지 못했습니다.";
  if (operation === "task.instance.set" && (typeof body.id !== "string" || !body.id || !isoDate(body.date) || !["open", "completed", "on_hold"].includes(body.status))) errors.instance = "반복 과제 날짜별 상태를 확인해 주세요.";
  if (operation === "reflection.save") {
    if (!isoDate(body.date)) errors.date = "날짜를 확인해 주세요.";
    if (!body.reflection || !Array.isArray(body.reflection.answers) || body.reflection.answers.length !== 6 || body.reflection.answers.some((answer) => typeof answer !== "string" || answer.length > 4000) || typeof body.reflection.freeText !== "string" || body.reflection.freeText.length > LIMIT.reflection) errors.reflection = "회고 원문을 확인해 주세요.";
  }
  if (operation === "weekly_reflection.save") {
    const value = body.reflection;
    if (!value || !isoDate(value.weekStart) || value.weekStart < "2026-11-02" || value.weekStart > "2026-11-30" || !["goal", "achievements", "failures", "nextActions", "freeText"].every((key) => typeof value[key] === "string" && value[key].length <= 12000)) errors.reflection = "주간 회고 내용을 확인해 주세요.";
  }
  if (operation === "decision.save") {
    if (typeof body.id !== "string" || body.id !== "career-transition") errors.id = "결정 기록을 찾지 못했습니다.";
    if (!body.patch || typeof body.patch !== "object" || Object.entries(body.patch).some(([key, value]) => !DECISION_FIELDS.includes(key) || typeof value !== "string" || value.length > LIMIT.reflection)) errors.patch = "결정 기록 내용을 확인해 주세요.";
  }
  if (operation === "experiment.link_project" && body.projectId !== null && (typeof body.projectId !== "string" || body.projectId.length > 100)) errors.projectId = "프로젝트를 확인해 주세요.";
  return Object.keys(errors).length ? { ok: false, errors } : { ok: true, value: body };
}

export function createPersonalOsStore(db) {
  async function seed(userId, now) {
    await db.prepare("INSERT OR IGNORE INTO personal_os_experiments (id, user_id, start_date, end_date, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)").bind(EXPERIMENT_ID, userId, START_DATE, END_DATE, now, now).run();
    await db.batch(HABITS.map((habit) => db.prepare("INSERT OR IGNORE INTO personal_os_habits (id, user_id, experiment_id, name, slot, sort_order, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)").bind(habit.id, userId, EXPERIMENT_ID, habit.name, habit.slot, habit.order, now, now)));
    await db.prepare("INSERT OR IGNORE INTO personal_os_decisions (id, user_id, experiment_id, title, fields_json, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)").bind("career-transition", userId, EXPERIMENT_ID, "삼성디스플레이 → Lam Research Field Process Engineer", JSON.stringify(EMPTY_DECISION), now, now).run();
  }

  return {
    async getSnapshotData(userId, now = new Date().toISOString(), selectedDate = kstDate(now)) {
      await seed(userId, now);
      const recurring = await db.prepare("SELECT id, repeat_rule AS repeatRule, recurrence_start_date AS startDate FROM personal_os_tasks WHERE user_id = ? AND experiment_id = ? AND repeat_rule != 'none' AND status != 'on_hold'").bind(userId, EXPERIMENT_ID).all();
      const instanceWrites = (recurring.results ?? []).filter((task) => task.startDate && selectedDate >= task.startDate && (task.repeatRule === "daily" || (task.repeatRule === "weekday" && ![0, 6].includes(new Date(`${selectedDate}T00:00:00Z`).getUTCDay())))).map((task) => db.prepare("INSERT OR IGNORE INTO personal_os_task_instances (user_id, experiment_id, task_id, day, status, created_at, updated_at) VALUES (?, ?, ?, ?, 'open', ?, ?)").bind(userId, EXPERIMENT_ID, task.id, selectedDate, now, now));
      if (instanceWrites.length) await db.batch(instanceWrites);
      const [habits, logs, tasks, reflections, decisions, life, projects, weekly] = await Promise.all([
        db.prepare("SELECT id, name, description, slot, sort_order AS \"order\", repeat_rule AS repeat, active, linked_project_id AS projectId FROM personal_os_habits WHERE user_id = ? AND experiment_id = ? AND active = 1 ORDER BY sort_order").bind(userId, EXPERIMENT_ID).all(),
        db.prepare("SELECT habit_id AS habitId, day, state, causes_json AS causesJson FROM personal_os_habit_logs WHERE user_id = ? AND experiment_id = ?").bind(userId, EXPERIMENT_ID).all(),
        db.prepare("SELECT t.id, t.title, t.status, t.due_date AS dueDate, t.priority, t.completed_on AS completedOn, t.source, t.repeat_rule AS repeatRule, t.project_id AS projectId, t.created_at AS createdAt, t.recurrence_start_date AS recurrenceStartDate, i.status AS instanceStatus, i.completed_on AS instanceCompletedOn FROM personal_os_tasks t LEFT JOIN personal_os_task_instances i ON i.task_id = t.id AND i.user_id = t.user_id AND i.experiment_id = t.experiment_id AND i.day = ? WHERE t.user_id = ? AND t.experiment_id = ? ORDER BY t.created_at DESC").bind(selectedDate, userId, EXPERIMENT_ID).all(),
        db.prepare("SELECT day, answers_json AS answersJson, free_text AS freeText FROM personal_os_reflections WHERE user_id = ? AND experiment_id = ? ORDER BY day").bind(userId, EXPERIMENT_ID).all(),
        db.prepare("SELECT id, title, fields_json AS fieldsJson FROM personal_os_decisions WHERE user_id = ? AND experiment_id = ? ORDER BY created_at").bind(userId, EXPERIMENT_ID).all(),
        db.prepare("SELECT g.id AS goalId, g.title AS goalTitle, g.description AS goalDescription, p.id AS projectId, p.title AS projectTitle, p.description AS projectDescription, p.status AS projectStatus FROM personal_os_experiments e LEFT JOIN life_projects p ON p.id = e.project_id AND p.user_id = e.user_id LEFT JOIN life_goals g ON g.id = p.goal_id AND g.user_id = p.user_id WHERE e.user_id = ? AND e.id = ?").bind(userId, EXPERIMENT_ID).first(),
        db.prepare("SELECT p.id, p.title, p.goal_id AS goalId, g.title AS goalTitle, p.status FROM life_projects p LEFT JOIN life_goals g ON g.id = p.goal_id AND g.user_id = p.user_id WHERE p.user_id = ? ORDER BY p.updated_at DESC").bind(userId).all(),
        db.prepare("SELECT week_start AS weekStart, goal, achievements, failures, next_actions AS nextActions, free_text AS freeText FROM personal_os_weekly_reflections WHERE user_id = ? AND experiment_id = ? ORDER BY week_start DESC").bind(userId, EXPERIMENT_ID).all(),
      ]);
      const habitLogs = Object.fromEntries((logs.results ?? []).map((row) => [`${row.habitId}:${row.day}`, { state: row.state, causes: parseJson(row.causesJson, []) }]));
      const taskRows = (tasks.results ?? []).map((row) => ({ ...row, status: row.repeatRule === "none" || row.status === "on_hold" ? row.status : (row.instanceStatus ?? "open"), completedOn: row.repeatRule === "none" ? row.completedOn : (row.instanceCompletedOn ?? null), instanceDay: row.repeatRule === "none" ? null : selectedDate, recurrenceStartDate: row.recurrenceStartDate, isScheduled: row.repeatRule === "none" || (row.status !== "on_hold" && Boolean(row.recurrenceStartDate) && selectedDate >= row.recurrenceStartDate && (row.repeatRule === "daily" || (row.repeatRule === "weekday" && ![0, 6].includes(new Date(`${selectedDate}T00:00:00Z`).getUTCDay())))), priority: Boolean(row.priority), repeat: row.repeatRule, createdAt: Date.parse(row.createdAt) || 0 }));
      const reflectionMap = Object.fromEntries((reflections.results ?? []).map((row) => [row.day, { answers: parseJson(row.answersJson, []), freeText: row.freeText }]));
      const decisionRows = (decisions.results ?? []).map((row) => ({ id: row.id, title: row.title, ...EMPTY_DECISION, ...parseJson(row.fieldsJson, {}) }));
      const weeklyMap = Object.fromEntries((weekly.results ?? []).map((row) => [row.weekStart, { ...row }]));
      return {
        snapshot: { source: "persistent", habits: (habits.results ?? []).map((habit) => ({ ...habit, active: Boolean(habit.active) })), habitLogs, tasks: taskRows, reflections: reflectionMap, decisions: decisionRows, weeklyReflections: weeklyMap },
        context: { goal: life?.goalId ? { id: life.goalId, title: life.goalTitle, description: life.goalDescription } : null, project: life?.projectId ? { id: life.projectId, title: life.projectTitle, description: life.projectDescription, status: life.projectStatus } : null, projects: projects.results ?? [] },
      };
    },

    async getSnapshot(userId, now = new Date().toISOString(), selectedDate = kstDate(now)) { return (await this.getSnapshotData(userId, now, selectedDate)).snapshot; },

    async mutate(userId, input, now = new Date().toISOString()) {
      const existing = await db.prepare("SELECT response_json AS responseJson FROM personal_os_mutations WHERE user_id = ? AND client_mutation_id = ?").bind(userId, input.clientMutationId).first();
      if (existing) return parseJson(existing.responseJson, null);
      await seed(userId, now);
      const saveResponse = async (response, statement) => {
        const mutation = db.prepare("INSERT INTO personal_os_mutations (user_id, client_mutation_id, response_json, created_at) VALUES (?, ?, ?, ?)").bind(userId, input.clientMutationId, JSON.stringify(response), now);
        try {
          const statements = statement ? (Array.isArray(statement) ? statement : [statement]) : [];
          await db.batch([...statements, mutation]);
        } catch (error) {
          const raced = await db.prepare("SELECT response_json AS responseJson FROM personal_os_mutations WHERE user_id = ? AND client_mutation_id = ?").bind(userId, input.clientMutationId).first();
          if (!raced) throw error;
          return parseJson(raced.responseJson, response);
        }
        const saved = await db.prepare("SELECT response_json AS responseJson FROM personal_os_mutations WHERE user_id = ? AND client_mutation_id = ?").bind(userId, input.clientMutationId).first();
        return parseJson(saved.responseJson, response);
      };
      const inputValue = input;
      if (inputValue.operation === "habit.set") {
        const { habitId, date, state } = inputValue;
        const ownedHabit = await db.prepare("SELECT id FROM personal_os_habits WHERE id = ? AND user_id = ? AND experiment_id = ? AND active = 1").bind(habitId, userId, EXPERIMENT_ID).first();
        if (!ownedHabit) throw new Error("NOT_FOUND");
        const causes = state === "failure" ? [...new Set(inputValue.causes ?? [])] : [];
        if (state === "unknown") {
          const result = { state: "unknown", causes: [] };
          return saveResponse(result, db.prepare("DELETE FROM personal_os_habit_logs WHERE user_id = ? AND experiment_id = ? AND habit_id = ? AND day = ?").bind(userId, EXPERIMENT_ID, habitId, date));
        }
        const result = { state, causes };
        return saveResponse(result, db.prepare("INSERT INTO personal_os_habit_logs (user_id, experiment_id, habit_id, day, state, causes_json, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(user_id, habit_id, day) DO UPDATE SET state = excluded.state, causes_json = excluded.causes_json, updated_at = excluded.updated_at").bind(userId, EXPERIMENT_ID, habitId, date, state, JSON.stringify(causes), now, now));
      }
      if (inputValue.operation === "habit.create") {
        const habit = inputValue.habit;
        if (habit.projectId && !(await db.prepare("SELECT id FROM life_projects WHERE id = ? AND user_id = ?").bind(habit.projectId, userId).first())) throw new Error("INVALID_RELATION");
        const id = crypto.randomUUID();
        const order = await db.prepare("SELECT COALESCE(MAX(sort_order), -1) + 1 AS nextOrder FROM personal_os_habits WHERE user_id = ? AND experiment_id = ?").bind(userId, EXPERIMENT_ID).first();
        const result = { id, name: habit.name.trim(), description: habit.description?.trim() ?? null, slot: habit.slot, order: order?.nextOrder ?? 0, repeat: habit.repeat ?? "daily", active: true, projectId: habit.projectId ?? null };
        const statement = db.prepare("INSERT INTO personal_os_habits (id, user_id, experiment_id, name, description, slot, sort_order, repeat_rule, active, linked_project_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?)").bind(id, userId, EXPERIMENT_ID, result.name, result.description, result.slot, result.order, result.repeat, result.projectId, now, now);
        return saveResponse(result, statement);
      }
      if (inputValue.operation === "habit.update") {
        const current = await db.prepare("SELECT id, name, description, slot, sort_order AS \"order\", repeat_rule AS repeat, active, linked_project_id AS projectId FROM personal_os_habits WHERE id = ? AND user_id = ? AND experiment_id = ?").bind(inputValue.id, userId, EXPERIMENT_ID).first();
        if (!current) throw new Error("NOT_FOUND");
        const patch = inputValue.patch;
        const projectId = patch.projectId === undefined ? current.projectId : patch.projectId;
        if (projectId && !(await db.prepare("SELECT id FROM life_projects WHERE id = ? AND user_id = ?").bind(projectId, userId).first())) throw new Error("INVALID_RELATION");
        const result = { ...current, ...patch, name: patch.name?.trim() ?? current.name, description: patch.description === undefined ? current.description : patch.description?.trim() ?? null, active: patch.active === undefined ? Boolean(current.active) : patch.active, repeat: patch.repeat ?? current.repeat, projectId };
        const statement = db.prepare("UPDATE personal_os_habits SET name = ?, description = ?, slot = ?, repeat_rule = ?, active = ?, linked_project_id = ?, updated_at = ? WHERE id = ? AND user_id = ? AND experiment_id = ?").bind(result.name, result.description, result.slot, result.repeat, result.active ? 1 : 0, result.projectId, now, inputValue.id, userId, EXPERIMENT_ID);
        return saveResponse(result, statement);
      }
      if (inputValue.operation === "task.instance.set") {
        const task = await db.prepare("SELECT id, repeat_rule AS repeat, recurrence_start_date AS startDate FROM personal_os_tasks WHERE id = ? AND user_id = ? AND experiment_id = ?").bind(inputValue.id, userId, EXPERIMENT_ID).first();
        if (!task || task.repeat === "none" || !task.startDate || inputValue.date < task.startDate || inputValue.date > END_DATE) throw new Error("NOT_FOUND");
        const dayOfWeek = new Date(`${inputValue.date}T00:00:00Z`).getUTCDay();
        if (task.repeat === "weekday" && [0, 6].includes(dayOfWeek)) throw new Error("NOT_FOUND");
        const completedOn = inputValue.status === "completed" ? inputValue.date : null;
        const statement = db.prepare("INSERT INTO personal_os_task_instances (user_id, experiment_id, task_id, day, status, completed_on, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(user_id, task_id, day) DO UPDATE SET status = excluded.status, completed_on = excluded.completed_on, updated_at = excluded.updated_at").bind(userId, EXPERIMENT_ID, inputValue.id, inputValue.date, inputValue.status, completedOn, now, now);
        return saveResponse({ id: inputValue.id, date: inputValue.date, status: inputValue.status }, statement);
      }
      if (inputValue.operation === "task.create") {
        const task = inputValue.task;
        const id = crypto.randomUUID();
        const status = task.status ?? "open";
        if (task.projectId && !(await db.prepare("SELECT id FROM life_projects WHERE id = ? AND user_id = ?").bind(task.projectId, userId).first())) throw new Error("INVALID_RELATION");
        const repeat = task.repeat ?? "none";
        const recurrenceStartDate = repeat === "none" ? null : (task.recurrenceStartDate ?? kstDate(now));
        const result = { id, title: task.title.trim(), status, dueDate: task.dueDate ?? null, priority: Boolean(task.priority), completedOn: status === "completed" ? kstDate(now) : null, source: task.source?.trim() || "30-day experiment", createdAt: Date.parse(now) || Date.now(), repeat, projectId: task.projectId ?? null, recurrenceStartDate };
        return saveResponse(result, db.prepare("INSERT INTO personal_os_tasks (id, user_id, experiment_id, title, status, due_date, priority, completed_on, source, repeat_rule, recurrence_start_date, project_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)").bind(id, userId, EXPERIMENT_ID, result.title, result.status, result.dueDate, result.priority ? 1 : 0, result.completedOn, result.source, result.repeat, result.recurrenceStartDate, result.projectId, now, now));
      }
      if (inputValue.operation === "task.update") {
        const task = await db.prepare("SELECT id, title, status, due_date AS dueDate, priority, completed_on AS completedOn, source, repeat_rule AS repeat, recurrence_start_date AS recurrenceStartDate, project_id AS projectId, created_at AS createdAt FROM personal_os_tasks WHERE id = ? AND user_id = ? AND experiment_id = ?").bind(inputValue.id, userId, EXPERIMENT_ID).first();
        if (!task) throw new Error("NOT_FOUND");
        const patch = inputValue.patch;
        if (patch.projectId && !(await db.prepare("SELECT id FROM life_projects WHERE id = ? AND user_id = ?").bind(patch.projectId, userId).first())) throw new Error("INVALID_RELATION");
        const next = { ...task, ...patch, title: patch.title?.trim() ?? task.title, dueDate: patch.dueDate === undefined ? task.dueDate : patch.dueDate, priority: patch.priority === undefined ? Boolean(task.priority) : patch.priority, repeat: patch.repeat ?? task.repeat };
        next.recurrenceStartDate = next.repeat === "none" ? task.recurrenceStartDate : task.recurrenceStartDate ?? kstDate(now);
        next.completedOn = next.status === "completed" ? task.completedOn ?? kstDate(now) : null;
        next.createdAt = Date.parse(task.createdAt) || 0;
        const statement = db.prepare("UPDATE personal_os_tasks SET title = ?, status = ?, due_date = ?, priority = ?, completed_on = ?, source = ?, repeat_rule = ?, recurrence_start_date = ?, project_id = ?, updated_at = ? WHERE id = ? AND user_id = ? AND experiment_id = ?").bind(next.title, next.status, next.dueDate, next.priority ? 1 : 0, next.completedOn, next.source, next.repeat, next.recurrenceStartDate, next.projectId, now, inputValue.id, userId, EXPERIMENT_ID);
        return saveResponse(next, statement);
      }
      if (inputValue.operation === "task.delete") {
        const row = await db.prepare("SELECT id FROM personal_os_tasks WHERE id = ? AND user_id = ? AND experiment_id = ?").bind(inputValue.id, userId, EXPERIMENT_ID).first();
        if (!row) throw new Error("NOT_FOUND");
        return saveResponse({ id: inputValue.id, deleted: true }, [
          db.prepare("DELETE FROM personal_os_task_instances WHERE task_id = ? AND user_id = ? AND experiment_id = ?").bind(inputValue.id, userId, EXPERIMENT_ID),
          db.prepare("DELETE FROM personal_os_tasks WHERE id = ? AND user_id = ? AND experiment_id = ?").bind(inputValue.id, userId, EXPERIMENT_ID),
        ]);
      }
      if (inputValue.operation === "reflection.save") {
        const { date, reflection } = inputValue;
        const result = { answers: reflection.answers, freeText: reflection.freeText };
        const statement = db.prepare("INSERT INTO personal_os_reflections (user_id, experiment_id, day, answers_json, free_text, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT(user_id, experiment_id, day) DO UPDATE SET answers_json = excluded.answers_json, free_text = excluded.free_text, updated_at = excluded.updated_at").bind(userId, EXPERIMENT_ID, date, JSON.stringify(reflection.answers), reflection.freeText, now, now);
        return saveResponse(result, statement);
      }
      if (inputValue.operation === "weekly_reflection.save") {
        const reflection = inputValue.reflection;
        const result = { ...reflection };
        const statement = db.prepare("INSERT INTO personal_os_weekly_reflections (user_id, experiment_id, week_start, goal, achievements, failures, next_actions, free_text, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(user_id, experiment_id, week_start) DO UPDATE SET goal = excluded.goal, achievements = excluded.achievements, failures = excluded.failures, next_actions = excluded.next_actions, free_text = excluded.free_text, updated_at = excluded.updated_at").bind(userId, EXPERIMENT_ID, reflection.weekStart, reflection.goal, reflection.achievements, reflection.failures, reflection.nextActions, reflection.freeText, now, now);
        return saveResponse(result, statement);
      }
      if (inputValue.operation === "decision.save") {
        const row = await db.prepare("SELECT fields_json AS fieldsJson FROM personal_os_decisions WHERE id = ? AND user_id = ? AND experiment_id = ?").bind(inputValue.id, userId, EXPERIMENT_ID).first();
        if (!row) throw new Error("NOT_FOUND");
        const fields = { ...EMPTY_DECISION, ...parseJson(row.fieldsJson, {}), ...inputValue.patch };
        const statement = db.prepare("UPDATE personal_os_decisions SET fields_json = ?, updated_at = ? WHERE id = ? AND user_id = ? AND experiment_id = ?").bind(JSON.stringify(fields), now, inputValue.id, userId, EXPERIMENT_ID);
        return saveResponse({ id: inputValue.id, title: "삼성디스플레이 → Lam Research Field Process Engineer", ...fields }, statement);
      }
      if (inputValue.operation === "experiment.link_project") {
        if (inputValue.projectId !== null) {
          const owned = await db.prepare("SELECT id FROM life_projects WHERE id = ? AND user_id = ?").bind(inputValue.projectId, userId).first();
          if (!owned) throw new Error("INVALID_RELATION");
        }
        const statement = db.prepare("UPDATE personal_os_experiments SET project_id = ?, updated_at = ? WHERE id = ? AND user_id = ?").bind(inputValue.projectId, now, EXPERIMENT_ID, userId);
        return saveResponse({ projectId: inputValue.projectId }, statement);
      }
      throw new Error("INVALID_OPERATION");
    },

    async attachProject(userId, projectId, now = new Date().toISOString()) {
      if (projectId !== null) {
        const owned = await db.prepare("SELECT id FROM life_projects WHERE id = ? AND user_id = ?").bind(projectId, userId).first();
        if (!owned) throw new Error("INVALID_RELATION");
      }
      const result = await db.prepare("UPDATE personal_os_experiments SET project_id = ?, updated_at = ? WHERE id = ? AND user_id = ?").bind(projectId, now, EXPERIMENT_ID, userId).run();
      return changed(result);
    },
  };
}

function kstDate(value) {
  const date = new Date(value);
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul", year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
}
