import { computeThirtyDayInsights, INSIGHT_PERIODS } from './thirty-days-insights.mjs';
import { MISS_CAUSES, addMissInsights } from './miss-insights.mjs';
import { addDays, diffDays, isIsoDate, todayKST } from './model.mjs';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_ITEMS = 12;
const MAX_LABEL = 30;
const MAX_REFLECTION = 5000;
// Weekdays an item counts on (2026-11-21): bitmask Mon=1 … Sun=64; 127 = every day (the default, and every existing item).
export const EVERY_DAY = 127;
const weekdayBit = day => 1 << ((new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7);

export class ThirtyDaysError extends Error {
  constructor(status, code, message) { super(message); this.status = status; this.code = code; }
}

const bad = (message = '입력값을 확인해 주세요.') => { throw new ThirtyDaysError(422, 'invalid_input', message); };
const missing = () => { throw new ThirtyDaysError(404, 'not_found', '항목을 찾을 수 없습니다.'); };
const keys = (body, allowed) => { if (Object.keys(body).some(key => !allowed.includes(key) && key !== 'clientMutationId')) bad('지원하지 않는 필드입니다.'); };
const asDay = value => {
  if (typeof value !== 'string') return '';
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? value.slice(0, 10) : todayKST(parsed);
};

/** Session-scoped store for the compact 30 Days record view. Existing Personal OS rows are read-only. */
export function createThirtyDaysStore(db, userId, { now = () => new Date() } = {}) {
  if (!userId) throw new ThirtyDaysError(401, 'unauthorized', '인증이 필요합니다.');
  const instant = now();
  const today = todayKST(instant);
  const timestamp = () => instant.toISOString();
  const stmt = (sql, ...args) => db.prepare(sql).bind(...args);
  const one = (sql, ...args) => stmt(sql, ...args).first();
  const rows = async (sql, ...args) => (await stmt(sql, ...args).all()).results ?? [];
  const checkedProjects = new Set();
  const project = async id => { checkedProjects.add(id); return (await one('SELECT id, title, kind, why, status, period_start AS start, period_end AS end FROM life_projects WHERE deleted_at IS NULL AND user_id = ? AND id = ?', userId, id)) ?? missing(); };
  const item = async id => (await one('SELECT id, project_id AS projectId, label, sort_order AS sortOrder, created_at AS createdAt, archived_at AS archivedAt FROM personal_os_day_items WHERE user_id = ? AND id = ?', userId, id)) ?? missing();
  const replay = async id => {
    const row = await one('SELECT response_json AS response FROM personal_os_mutations WHERE user_id = ? AND client_mutation_id = ?', userId, id);
    return row ? JSON.parse(row.response) : null;
  };
  async function mutate(body, prepare) {
    if (typeof body.clientMutationId !== 'string' || !UUID.test(body.clientMutationId)) bad('clientMutationId UUID가 필요합니다.');
    const mutationId = body.clientMutationId.toLowerCase();
    const previous = await replay(mutationId);
    if (previous !== null) return previous;
    let guard;
    try {
      checkedProjects.clear();
      const prepared = await prepare();
      const { result, statements } = prepared;
      guard = prepared.guard;
      const receipt = guard
        ? stmt(`INSERT INTO personal_os_mutations (user_id, client_mutation_id, response_json, created_at)
          VALUES (?, ?, CASE WHEN EXISTS (${guard.sql}) THEN ? ELSE NULL END, ?)`, userId, mutationId, ...guard.args, JSON.stringify(result), timestamp())
        : stmt('INSERT INTO personal_os_mutations (user_id, client_mutation_id, response_json, created_at) VALUES (?, ?, ?, ?)', userId, mutationId, JSON.stringify(result), timestamp());
      await db.batch([
        receipt,
        ...[...checkedProjects].map(projectId => stmt("INSERT INTO personal_os_mutations(user_id,client_mutation_id,response_json,created_at) SELECT NULL,NULL,NULL,NULL WHERE NOT EXISTS(SELECT 1 FROM life_projects WHERE user_id=? AND id=? AND deleted_at IS NULL)",userId,projectId)),
        ...statements,
      ]);
      return result;
    } catch (error) {
      const winner = await replay(mutationId);
      if (winner !== null) return winner;
      if (guard && !(await one(guard.sql, ...guard.args))) throw guard.error;
      if (String(error?.message ?? '').includes('personal_os_day_items_active_label_idx')) throw new ThirtyDaysError(409, 'duplicate_label', '같은 이름의 활성 항목이 있습니다.');
      throw error;
    }
  }
  function label(value) {
    if (typeof value !== 'string') bad('이름을 입력해 주세요.');
    const normalized = value.trim();
    if (!normalized || [...normalized].length > MAX_LABEL) bad('이름은 1–30자여야 합니다.');
    return normalized;
  }
  function date(value) { if (!isIsoDate(value)) bad('날짜는 YYYY-MM-DD 형식이어야 합니다.'); return value; }
  function weekdays(value) { if (!Number.isInteger(value) || value < 1 || value > EVERY_DAY) bad('요일은 하루 이상 골라 주세요.'); return value; }
  // Schedules by item, oldest first. A change applies from its day on, so earlier days keep the rule they had.
  async function scheduleMap(where, ...args) {
    const found = await rows(`SELECT s.item_id AS itemId, s.effective_from AS effectiveFrom, s.weekdays FROM personal_os_day_items i
      CROSS JOIN personal_os_day_item_schedules s ON i.user_id = s.user_id AND i.id = s.item_id WHERE i.user_id = ? AND ${where} ORDER BY s.effective_from`, userId, ...args);
    const map = new Map();
    for (const row of found) map.set(row.itemId, [...(map.get(row.itemId) ?? []), row]);
    return map;
  }
  // A weekday change applies from yesterday (2026-11-22): yesterday's record can still be edited, so it follows the new
  // rule too (e.g. Weekend set up on Sunday also covers Saturday). Days before that keep the rule they had.
  const scheduleFrom = addDays(today, -1);
  const weekdaysOn = (schedules, itemId, day) => {
    let value = EVERY_DAY;
    for (const row of schedules.get(itemId) ?? []) { if (row.effectiveFrom <= day) value = row.weekdays; else break; }
    return value;
  };
  async function countActive(projectId) {
    return (await one('SELECT count(*) AS count FROM personal_os_day_items WHERE user_id = ? AND project_id = ? AND archived_at IS NULL', userId, projectId)).count;
  }
  async function ensureUniqueLabel(projectId, value, exceptId = null) {
    const found = await one(`SELECT 1 AS found FROM personal_os_day_items WHERE user_id = ? AND project_id = ? AND archived_at IS NULL AND label = ? COLLATE NOCASE AND (? IS NULL OR id <> ?) LIMIT 1`, userId, projectId, value, exceptId, exceptId);
    if (found) throw new ThirtyDaysError(409, 'duplicate_label', '같은 이름의 활성 항목이 있습니다.');
  }
  // On the list on `day` (created, not yet deleted), whatever the weekday.
  function listed(itemRow, day) {
    const created = asDay(itemRow.createdAt);
    const archived = itemRow.archivedAt ? asDay(itemRow.archivedAt) : null;
    return day >= created && (!archived || day < archived);
  }
  // Counted on `day`: listed, and the day is one of its weekdays then.
  function target(itemRow, day, schedules) {
    return listed(itemRow, day) && (!schedules || (weekdaysOn(schedules, itemRow.id, day) & weekdayBit(day)) !== 0);
  }
  async function projectRows(projectId) {
    return rows('SELECT id, label, sort_order AS sortOrder, created_at AS createdAt, archived_at AS archivedAt FROM personal_os_day_items WHERE user_id = ? AND project_id = ? ORDER BY sort_order, created_at, id', userId, projectId);
  }
  async function checkMap(projectId, from, to) {
    const checked = await rows(`SELECT c.item_id AS itemId, c.date, c.checked_at AS checkedAt FROM personal_os_day_items i
      CROSS JOIN personal_os_day_checks c ON i.user_id = c.user_id AND i.id = c.item_id
      WHERE i.user_id = ? AND i.project_id = ? AND c.date BETWEEN ? AND ?`, userId, projectId, from, to);
    return new Map(checked.map(row => [`${row.itemId}:${row.date}`,row.checkedAt]));
  }
  async function missRows(projectId,from,to) {
    const found=await rows(`SELECT m.item_id AS itemId,m.date,m.causes_json,m.note,m.updated_at AS updatedAt
      FROM personal_os_day_items i CROSS JOIN personal_os_day_misses m ON m.user_id=i.user_id AND m.item_id=i.id
      WHERE i.user_id=? AND i.project_id=? AND m.date BETWEEN ? AND ? LIMIT 50001`,userId,projectId,from,to);
    if(found.length>50000)throw new ThirtyDaysError(422,'insights_limit','기록 범위를 확인해 주세요.');
    return found.map(({causes_json,...r})=>({...r,causes:JSON.parse(causes_json)}));
  }
  async function missContext(projectId,selectedDate,itemId) {
    const p=await habitProject(projectId),current=await item(itemId);date(selectedDate);
    if(current.projectId!==projectId)missing();
    if(selectedDate>today||selectedDate<(p.start??'2026-11-06')||selectedDate>(p.end??'2026-12-05'))bad('챌린지 기간의 오늘 또는 지난 날짜를 선택해 주세요.');
    const schedules=await scheduleMap('s.item_id = ?',itemId);
    if(!target(current,selectedDate,schedules))missing();
    if(await one('SELECT 1 AS found FROM personal_os_day_checks WHERE user_id=? AND item_id=? AND date=?',userId,itemId,selectedDate))bad('완료한 항목에는 실패 사유를 저장할 수 없습니다.');
    return current;
  }
  const missGuard=(itemId,selectedDate)=>stmt(`INSERT INTO personal_os_mutations(user_id,client_mutation_id,response_json,created_at)
    SELECT NULL,NULL,NULL,NULL WHERE EXISTS(SELECT 1 FROM personal_os_day_checks WHERE user_id=? AND item_id=? AND date=?)`,userId,itemId,selectedDate);
  async function commitMiss(projectId,selectedDate,itemId,statements) {
    try {await db.batch([missGuard(itemId,selectedDate),stmt("INSERT INTO personal_os_mutations(user_id,client_mutation_id,response_json,created_at) SELECT NULL,NULL,NULL,NULL WHERE NOT EXISTS(SELECT 1 FROM life_projects WHERE user_id=? AND id=? AND deleted_at IS NULL)",userId,projectId),...statements]);}
    catch(error){if(/NOT NULL constraint failed: personal_os_mutations/i.test(String(error?.message)))await missContext(projectId,selectedDate,itemId);throw error;}
  }
  const allDates = (start, end) => Array.from({ length: Math.max(0, diffDays(end, start) + 1) }, (_, index) => addDays(start, index));
  async function day(projectId, selectedDate = today, historyCount = 4) {
    if (!Number.isInteger(historyCount) || historyCount < 4 || historyCount > 14) bad("historyDays는 4–14 정수여야 합니다.");
    const p = await project(projectId);
    const start = p.start ?? '2026-11-06';
    const end = p.end ?? '2026-12-05';
    if (!isIsoDate(selectedDate) || selectedDate < addDays(start, -3) || selectedDate > end) bad('실험 기간의 날짜를 선택해 주세요.');
    const items = await projectRows(projectId);
    const checks = await checkMap(projectId, start, end);
    const misses = new Map((await missRows(projectId,selectedDate,selectedDate)).map(m=>[m.itemId,m]));
    const schedules = await scheduleMap('i.project_id = ?', projectId);
    const counted = (row, dateValue) => target(row, dateValue, schedules);
    const all = allDates(start, end);
    const onDate = items.filter(row => counted(row, selectedDate));
    const rateFor = dateValue => {
      const eligible = items.filter(row => counted(row, dateValue));
      if (!eligible.length) return null;
      const count = eligible.filter(row => checks.has(`${row.id}:${dateValue}`)).length;
      return Math.round((count / eligible.length) * 100);
    };
    const cutoff = selectedDate < today ? selectedDate : today;
    const beforeToday = addDays(cutoff, -1);
    let numerator = 0;
    let denominator = 0;
    for (const dateValue of all) {
      if (dateValue > beforeToday) break;
      const eligible = items.filter(row => counted(row, dateValue));
      denominator += eligible.length;
      numerator += eligible.filter(row => checks.has(`${row.id}:${dateValue}`)).length;
    }
    let streak = 0;
    const todayItems = items.filter(row => counted(row, today));
    const includeToday = cutoff === today && todayItems.length > 0 && todayItems.every(row => checks.has(`${row.id}:${today}`));
    const streakStart = cutoff === today && !includeToday ? addDays(cutoff, -1) : cutoff;
    for (let dateValue = streakStart; dateValue >= start; dateValue = addDays(dateValue, -1)) {
      const eligible = items.filter(row => counted(row, dateValue));
      if (!eligible.length) continue; // nothing scheduled that day (e.g. a weekend with weekday-only items)
      if (eligible.some(row => !checks.has(`${row.id}:${dateValue}`))) break;
      streak += 1;
    }
    const mondayOffset = (new Date(`${selectedDate}T00:00:00Z`).getUTCDay() + 6) % 7;
    const weekStart = addDays(selectedDate, -mondayOffset);
    const weekly = await one('SELECT kept FROM personal_os_day_weekly_keeps WHERE user_id = ? AND project_id = ? AND week_start = ?', userId, projectId, weekStart);
    const reflection = await one('SELECT body, updated_at AS updatedAt FROM personal_os_day_reflections WHERE user_id = ? AND project_id = ? AND date = ?', userId, projectId, selectedDate);
    const historyDays = allDates(addDays(selectedDate, -(historyCount - 1)), selectedDate);
    return {
      experiment: { id: projectId, title: projectId.startsWith('experiment-') ? '30 Days Project' : p.title, startDate: start, endDate: end, dayNumber: diffDays(selectedDate, start) + 1, totalDays: diffDays(end, start) + 1 },
      date: selectedDate,
      items: onDate.filter(row => !row.archivedAt || selectedDate < asDay(row.archivedAt)).map(row => ({ id: row.id, label: row.label, sortOrder: row.sortOrder, done: checks.has(`${row.id}:${selectedDate}`), checkedAt:checks.get(`${row.id}:${selectedDate}`)??null, miss:checks.has(`${row.id}:${selectedDate}`)||!misses.has(row.id)?null:{causes:misses.get(row.id).causes,note:misses.get(row.id).note}, weekdays: weekdaysOn(schedules, row.id, selectedDate) })),
      // Every item on the list that day, including ones not counted on its weekday (for editing).
      listItems: items.filter(row => listed(row, selectedDate)).map(row => ({ id: row.id, label: row.label, sortOrder: row.sortOrder, weekdays: weekdaysOn(schedules, row.id, selectedDate), scheduled: counted(row, selectedDate) })),
      summary: { cumulativeRate: denominator ? Math.round((numerator / denominator) * 100) : 0, longestStreak: streak },
      weekly: { weekStart, kept: weekly ? Boolean(weekly.kept) : null },
      calendar: all.map(dateValue => ({ date: dateValue, rate: dateValue > today ? null : rateFor(dateValue), isToday: dateValue === today, isFuture: dateValue > today })),
      history: items.map(row => ({ itemId: row.id, label: row.label, days: historyDays.map(dateValue => {
        if (!counted(row, dateValue)) return 'na';
        if (checks.has(`${row.id}:${dateValue}`)) return 'done';
        return dateValue >= today ? 'pending' : 'missed';
      }) })),
      reflection: { body: reflection?.body ?? '', updatedAt: reflection ? Date.parse(reflection.updatedAt) : null },
    };
  }
  const challenge = p => ({ id:p.id,title:p.title,kind:'habit',why:p.why??null,start:p.start,end:p.end,
    dayNumber:diffDays(today,p.start)+1,totalDays:diffDays(p.end,p.start)+1,status:p.status });
  const habitProject = async id => { const p=await project(id);if(p.kind!=='habit')missing();return p; };
  return {
    createChallenge(body) { return mutate(body,async()=>{
      keys(body,['title','why','start','end','items']);
      if(typeof body.title!=='string'||!body.title.trim()||body.title.trim().length>160)bad();
      if(body.why!==undefined && body.why!==null && (typeof body.why!=='string'||body.why.length>5000))bad();
      date(body.start);date(body.end);if(body.start>body.end||diffDays(body.end,body.start)>3650)bad();
      if(!Array.isArray(body.items)||body.items.length<1||body.items.length>MAX_ITEMS)bad();
      const labels=new Set();
      const items=body.items.map((input,sortOrder)=>{
        if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).some(k=>!['label','weekdays'].includes(k)))bad();
        const value=label(input.label),key=value.toLowerCase();if(labels.has(key))bad('항목 이름이 중복됩니다.');labels.add(key);
        return {id:crypto.randomUUID(),label:value,sortOrder,weekdays:input.weekdays===undefined?EVERY_DAY:weekdays(input.weekdays),done:false};
      });
      const id='habit-'+crypto.randomUUID(),p={id,title:body.title.trim(),why:body.why??null,start:body.start,end:body.end,status:'active'};
      const result={challenge:challenge(p),items:items.map(i=>({...i,challengeId:id}))};
      return {result,statements:[
        stmt("INSERT INTO life_projects(id,user_id,title,status,kind,why,period_start,period_end,created_at,updated_at) VALUES(?,?,?,'active','habit',?,?,?,?,?)",id,userId,p.title,p.why,p.start,p.end,timestamp(),timestamp()),
        ...items.flatMap(i=>[
          stmt('INSERT INTO personal_os_day_items(user_id,id,project_id,label,sort_order,created_at) VALUES(?,?,?,?,?,?)',userId,i.id,id,i.label,i.sortOrder,timestamp()),
          stmt('INSERT INTO personal_os_day_item_schedules(user_id,item_id,effective_from,weekdays,created_at) VALUES(?,?,?,?,?)',userId,i.id,p.start,i.weekdays,timestamp()),
        ]),
      ]};
    }); },
    async challenges() {
      return {challenges:(await rows("SELECT id,title,why,status,period_start AS start,period_end AS end FROM life_projects WHERE deleted_at IS NULL AND user_id=? AND kind='habit' AND archived_at IS NULL ORDER BY created_at DESC,id",userId)).map(challenge)};
    },
    async challenge(id) {return {challenge:challenge(await habitProject(id))};},
    async today() {
      const [projectResult,itemResult]=await db.batch([
        stmt("SELECT id,title,why,status,period_start AS start,period_end AS end FROM life_projects WHERE deleted_at IS NULL AND user_id=? AND kind='habit' AND status='active' AND archived_at IS NULL AND period_start<=? AND period_end>=? ORDER BY created_at DESC,id",userId,today,today),
        stmt(`SELECT i.id,i.project_id AS challengeId,i.label,i.sort_order AS sortOrder,i.created_at AS createdAt,
          coalesce((SELECT s.weekdays FROM personal_os_day_item_schedules s WHERE s.user_id=i.user_id AND s.item_id=i.id AND s.effective_from<=? ORDER BY s.effective_from DESC LIMIT 1),127) AS weekdays,
          EXISTS(SELECT 1 FROM personal_os_day_checks c WHERE c.user_id=i.user_id AND c.item_id=i.id AND c.date=?) AS done
          FROM life_projects p CROSS JOIN personal_os_day_items i ON i.user_id=p.user_id AND i.project_id=p.id
          WHERE p.user_id=? AND p.kind='habit' AND p.status='active' AND p.deleted_at IS NULL AND p.archived_at IS NULL AND p.period_start<=? AND p.period_end>=? AND i.archived_at IS NULL
          ORDER BY p.created_at DESC,p.id,i.sort_order,i.created_at,i.id`,today,today,userId,today,today),
      ]);
      const projects=projectResult.results??[],found=itemResult.results??[];
      const challenges=projects.map(challenge),map=new Map(challenges.map(p=>[p.id,p]));
      return {date:today,challenges,items:found.filter(i=>asDay(i.createdAt)<=today&&(i.weekdays&weekdayBit(today))!==0).map(i=>{
        const p=map.get(i.challengeId);return {id:i.id,challengeId:p.id,challengeTitle:p.title,label:i.label,sortOrder:i.sortOrder,weekdays:i.weekdays,done:Boolean(i.done),dayNumber:p.dayNumber,totalDays:p.totalDays};
      })};
    },
    async active() {
      const row = await one(`SELECT id, title, period_start AS start, period_end AS end FROM life_projects WHERE deleted_at IS NULL AND user_id = ? AND id LIKE 'experiment-%' AND archived_at IS NULL ORDER BY created_at DESC LIMIT 1`, userId) ?? await one("SELECT id,title,period_start AS start,period_end AS end FROM life_projects WHERE deleted_at IS NULL AND user_id=? AND kind='habit' AND archived_at IS NULL ORDER BY created_at DESC,id LIMIT 1",userId);
      if (!row) missing();
      return { experiment: { id: row.id, title: row.id.startsWith('experiment-') ? '30 Days Project' : row.title, startDate: row.start ?? '2026-11-06', endDate: row.end ?? '2026-12-05', dayNumber: diffDays(today, row.start ?? '2026-11-06') + 1, totalDays: diffDays(row.end ?? '2026-12-05', row.start ?? '2026-11-06') + 1 }, date: today };
    },
    day,
    async putMiss(projectId,selectedDate,itemId,body) {
      keys(body,['causes','note']);await missContext(projectId,selectedDate,itemId);
      if(!Array.isArray(body.causes)||body.causes.length>3||new Set(body.causes).size!==body.causes.length||body.causes.some(c=>!MISS_CAUSES.includes(c)))bad('실패 사유는 최대 3개까지 선택해 주세요.');
      if(body.note!==undefined&&body.note!==null&&(typeof body.note!=='string'||[...body.note].length>140))bad('메모는 최대 140자입니다.');
      const causes=MISS_CAUSES.filter(c=>body.causes.includes(c)),note=body.note??null;
      await commitMiss(projectId,selectedDate,itemId,[stmt('INSERT INTO personal_os_day_misses(user_id,item_id,date,causes_json,note,updated_at) VALUES(?,?,?,?,?,?) ON CONFLICT(user_id,item_id,date) DO UPDATE SET causes_json=excluded.causes_json,note=excluded.note,updated_at=excluded.updated_at',userId,itemId,selectedDate,JSON.stringify(causes),note,timestamp())]);
      return {ok:true,miss:{itemId,date:selectedDate,causes,note,updatedAt:timestamp()}};
    },
    async deleteMiss(projectId,selectedDate,itemId,body) {
      keys(body,[]);await missContext(projectId,selectedDate,itemId);
      await commitMiss(projectId,selectedDate,itemId,[stmt('DELETE FROM personal_os_day_misses WHERE user_id=? AND item_id=? AND date=?',userId,itemId,selectedDate)]);
      return {ok:true,miss:null};
    },
    async insights(projectId,{period='all',baseItemId=null,includeRecord=false}={}) {
      const p=await habitProject(projectId),start=p.start??'2026-11-06',end=p.end??'2026-12-05';
      if(!INSIGHT_PERIODS.includes(period)||!isIsoDate(start)||!isIsoDate(end)||start>end||diffDays(end,start)>3650)bad();
      const items=await projectRows(projectId);if(items.length>1000||items.length*(diffDays(end,start)+1)>100000)throw new ThirtyDaysError(422,'insights_limit','기록 범위를 확인해 주세요.');
      if(baseItemId!==null&&!items.some(i=>i.id===baseItemId))bad('기준 항목을 확인해 주세요.');
      const checks=await checkMap(projectId,start,end),misses=await missRows(projectId,start,end),schedules=await scheduleMap('i.project_id = ?',projectId);
      const experiment={startDate:start,endDate:end,today},dates=allDates(start,end);
      const record={items:items.map(row=>({itemId:row.id,label:row.label,byDate:Object.fromEntries(dates.map(d=>[d,!target(row,d,schedules)?'na':checks.has(row.id+':'+d)?'done':d>=today?'pending':'missed']))})),weekly:Object.fromEntries((await rows('SELECT week_start,kept FROM personal_os_day_weekly_keeps WHERE user_id=? AND project_id=?',userId,projectId)).map(r=>[r.week_start,Boolean(r.kept)]))};
      const insights=computeThirtyDayInsights(experiment,record,{period,baseItemId,activeItemIds:items.filter(i=>!i.archivedAt).map(i=>i.id)});
      return {...addMissInsights(insights,{experiment,record,misses,checks:[...checks].map(([key,checkedAt])=>({itemId:key.slice(0,-11),date:key.slice(-10),checkedAt}))}),...(includeRecord?{record}:{})};
    },
    async reflections(projectId, from, to) {
      const p = await project(projectId);
      const start = p.start ?? '2026-11-06', end = p.end ?? '2026-12-05';
      from ??= start; to ??= end;
      if (!isIsoDate(from) || !isIsoDate(to) || from > to) bad('날짜 범위를 확인해 주세요.');
      from = from < start ? start : from;
      to = [to, end, today].sort()[0];
      if (from > to) return { reflections: [] };
      const items = await rows('SELECT date, body, updated_at AS updatedAt FROM personal_os_day_reflections WHERE user_id=? AND project_id=? AND date>=? AND date<=? ORDER BY date DESC', userId, projectId, from, to);
      return { reflections: items.filter(row => row.body.trim()).map(row => ({ ...row, dayNumber: diffDays(row.date, start) + 1, updatedAt: Date.parse(row.updatedAt) })) };
    },
    createItem(projectId, body) { return mutate(body, async () => {
      keys(body, ['label', 'weekdays']); await project(projectId);
      const value = label(body.label); const count = await countActive(projectId);
      const days = Object.hasOwn(body, 'weekdays') ? weekdays(body.weekdays) : EVERY_DAY;
      if (count >= MAX_ITEMS) throw new ThirtyDaysError(409, 'item_limit', '활성 항목은 최대 12개입니다.');
      await ensureUniqueLabel(projectId, value);
      const sortOrder = count ? (await one('SELECT max(sort_order) AS value FROM personal_os_day_items WHERE user_id = ? AND project_id = ? AND archived_at IS NULL', userId, projectId)).value + 1 : 0;
      const result = { id: crypto.randomUUID(), label: value, sortOrder, done: false, weekdays: days };
      return { result, guard: { sql: 'SELECT 1 WHERE (SELECT count(*) FROM personal_os_day_items WHERE user_id = ? AND project_id = ? AND archived_at IS NULL) < 12', args: [userId, projectId], error: new ThirtyDaysError(409, 'item_limit', '활성 항목은 최대 12개입니다.') }, statements: [stmt('INSERT INTO personal_os_day_items (user_id, id, project_id, label, sort_order, created_at, archived_at) VALUES (?, ?, ?, ?, ?, ?, NULL)', userId, result.id, projectId, value, sortOrder, timestamp()),
        ...(days === EVERY_DAY ? [] : [stmt('INSERT INTO personal_os_day_item_schedules (user_id, item_id, effective_from, weekdays, created_at) VALUES (?, ?, ?, ?, ?)', userId, result.id, scheduleFrom, days, timestamp())])] };
    }); },
    updateItem(id, body) { return mutate(body, async () => {
      keys(body, ['label', 'sort_order', 'weekdays']); const current = await item(id); if (current.archivedAt) missing();
      const patch = {};
      const schedules = await scheduleMap('s.item_id = ?', id);
      const currentDays = weekdaysOn(schedules, id, today), fromDays = weekdaysOn(schedules, id, scheduleFrom);
      const later = (schedules.get(id) ?? []).some(row => row.effectiveFrom > scheduleFrom);
      if (Object.hasOwn(body, 'weekdays')) patch.weekdays = weekdays(body.weekdays);
      if (Object.hasOwn(body, 'label')) patch.label = label(body.label);
      if (Object.hasOwn(body, 'sort_order')) { if (!Number.isInteger(body.sort_order) || body.sort_order < 0 || body.sort_order > 1000) bad('순서는 0–1000 사이여야 합니다.'); patch.sortOrder = body.sort_order; }
      if (!Object.keys(patch).length) bad('변경할 값이 없습니다.');
      if (patch.label && patch.label !== current.label) await ensureUniqueLabel(current.projectId, patch.label, id);
      const result = { id, label: patch.label ?? current.label, sortOrder: patch.sortOrder ?? current.sortOrder, weekdays: patch.weekdays ?? currentDays };
      const statements = [stmt('UPDATE personal_os_day_items SET label = ?, sort_order = ? WHERE user_id = ? AND id = ?', result.label, result.sortOrder, userId, id)];
      // A weekday change applies from today (KST); earlier days keep their rule. Same-day changes keep the last value.
      // Written from yesterday on: later rows (e.g. one made today) are replaced, so yesterday and today agree. Nothing is
      // written when both already have this rule.
      if (patch.weekdays !== undefined && (patch.weekdays !== currentDays || patch.weekdays !== fromDays || later)) statements.push(
        stmt('DELETE FROM personal_os_day_item_schedules WHERE user_id = ? AND item_id = ? AND effective_from > ?', userId, id, scheduleFrom),
        stmt(`INSERT INTO personal_os_day_item_schedules (user_id, item_id, effective_from, weekdays, created_at) VALUES (?, ?, ?, ?, ?)
        ON CONFLICT(user_id, item_id, effective_from) DO UPDATE SET weekdays = excluded.weekdays, created_at = excluded.created_at`, userId, id, scheduleFrom, patch.weekdays, timestamp()));
      if (result.label !== current.label) statements.push(stmt('INSERT INTO personal_os_day_item_revisions (user_id, id, item_id, changed_at, old_label, new_label) VALUES (?, ?, ?, ?, ?, ?)', userId, crypto.randomUUID(), id, timestamp(), current.label, result.label));
      return { result, statements };
    }); },
    archiveItem(id, body) { return mutate(body, async () => {
      keys(body, []); const current = await item(id); if (current.archivedAt) return { result: { id, archived: true }, statements: [] };
      const count = await countActive(current.projectId);
      if (count <= 1) throw new ThirtyDaysError(409, 'minimum_items', '활성 항목은 최소 1개여야 합니다.');
      return { result: { id, archived: true }, guard: { sql: 'SELECT 1 WHERE (SELECT count(*) FROM personal_os_day_items WHERE user_id = ? AND project_id = ? AND archived_at IS NULL) > 1', args: [userId, current.projectId], error: new ThirtyDaysError(409, 'minimum_items', '활성 항목은 최소 1개여야 합니다.') }, statements: [stmt('UPDATE personal_os_day_items SET archived_at = ? WHERE user_id = ? AND id = ? AND archived_at IS NULL', timestamp(), userId, id)] };
    }); },
    restoreItem(id, body) { return mutate(body, async () => {
      keys(body, []); const current = await item(id); if (!current.archivedAt) return { result: { id, restored: true }, statements: [] };
      if (await countActive(current.projectId) >= MAX_ITEMS) throw new ThirtyDaysError(409, 'item_limit', '활성 항목은 최대 12개입니다.');
      await ensureUniqueLabel(current.projectId, current.label, id);
      return { result: { id, restored: true }, guard: { sql: 'SELECT 1 WHERE (SELECT count(*) FROM personal_os_day_items WHERE user_id = ? AND project_id = ? AND archived_at IS NULL) < 12', args: [userId, current.projectId], error: new ThirtyDaysError(409, 'item_limit', '활성 항목은 최대 12개입니다.') }, statements: [stmt('UPDATE personal_os_day_items SET archived_at = NULL WHERE user_id = ? AND id = ?', userId, id)] };
    }); },
    setCheck(id, dateValue, body) { return mutate(body, async () => {
      keys(body, ['done']); date(dateValue); if (typeof body.done !== 'boolean') bad('done은 boolean이어야 합니다.');
      const current = await item(id); const yesterday = addDays(today, -1);
      if (dateValue !== today && dateValue !== yesterday) throw new ThirtyDaysError(403, 'read_only', '체크는 오늘과 어제만 수정할 수 있습니다.');
      const p = await project(current.projectId);
      // Checking needs the day to be one of the item's weekdays; clearing a check only needs the item on the list.
      const schedules = await scheduleMap('s.item_id = ?', id);
      if (dateValue < (p.start ?? '2026-11-06') || dateValue > (p.end ?? '2026-12-05') || !(body.done ? target(current, dateValue, schedules) : listed(current, dateValue))) missing();
      const result = { itemId: id, date: dateValue, done: body.done,checkedAt:body.done?timestamp():null };
      const statements = body.done
        ? [stmt('INSERT INTO personal_os_day_checks (user_id, item_id, date, checked_at) VALUES (?, ?, ?, ?) ON CONFLICT(user_id, item_id, date) DO UPDATE SET checked_at = excluded.checked_at', userId, id, dateValue, timestamp())]
        : [stmt('DELETE FROM personal_os_day_checks WHERE user_id = ? AND item_id = ? AND date = ?', userId, id, dateValue)];
      if(body.done)statements.push(stmt('DELETE FROM personal_os_day_misses WHERE user_id=? AND item_id=? AND date=?',userId,id,dateValue));
      return { result, statements };
    }); },
    saveWeekly(projectId, weekStart, body) { return mutate(body, async () => {
      keys(body, ['kept']); await project(projectId); date(weekStart);
      if (new Date(`${weekStart}T00:00:00Z`).getUTCDay() !== 1 || weekStart > today || typeof body.kept !== 'boolean') bad('월요일과 kept boolean 값을 확인해 주세요.');
      const result = { weekStart, kept: body.kept };
      return { result, statements: [stmt(`INSERT INTO personal_os_day_weekly_keeps (user_id, project_id, week_start, kept, updated_at) VALUES (?, ?, ?, ?, ?)
        ON CONFLICT(user_id, project_id, week_start) DO UPDATE SET kept = excluded.kept, updated_at = excluded.updated_at`, userId, projectId, weekStart, body.kept ? 1 : 0, timestamp())] };
    }); },
    saveReflection(projectId, dateValue, body) { return mutate(body, async () => {
      keys(body, ['body']); await project(projectId); date(dateValue);
      if (dateValue !== today && dateValue !== addDays(today, -1)) throw new ThirtyDaysError(403, 'read_only', '회고는 오늘과 어제만 수정할 수 있습니다.');
      if (typeof body.body !== 'string' || body.body.length > MAX_REFLECTION) bad('회고는 최대 5,000자까지 저장할 수 있습니다.');
      const result = { body: body.body, updatedAt: Date.parse(timestamp()) };
      return { result, statements: [stmt(`INSERT INTO personal_os_day_reflections (user_id, project_id, date, body, updated_at) VALUES (?, ?, ?, ?, ?)
        ON CONFLICT(user_id, project_id, date) DO UPDATE SET body = excluded.body, updated_at = excluded.updated_at`, userId, projectId, dateValue, body.body, timestamp())] };
    }); },
  };
}
