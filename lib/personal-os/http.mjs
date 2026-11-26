import { createPersonalOsStore, PersonalOsError } from './store.mjs';
import { createThirtyDaysStore } from './thirty-days.mjs';

/** Shared route boundary, injected session lookup keeps authentication before all DB work. */
export async function handlePersonalOsRequest(request, { getUser, db, now = () => new Date() }) {
  const json = (value, status = 200, headers = {}) => Response.json(value, { status, headers: { 'Cache-Control': 'private, no-store', ...headers } });
  try {
    const user = await getUser();
    if (!user) throw new PersonalOsError(401, 'unauthorized', '인증이 필요합니다.');
    if (!db) throw new Error('unavailable');
    const requestInstant = now();
    const requestClock = () => requestInstant;
    const store = createPersonalOsStore(db, user.userId, { now: requestClock });
    const url = new URL(request.url); const method = request.method;
    const path = url.pathname.replace(/^\/api\/life\//, '').split('/').map(decodeURIComponent);
    let body = {};
    if (method !== 'GET') {
      const raw = await request.text(); if (raw.length > 200000) throw new PersonalOsError(400, 'invalid_input', '요청이 너무 큽니다.');
      try { body = !raw&&method==='DELETE'?{}:JSON.parse(raw); } catch { throw new PersonalOsError(400, 'invalid_json', 'JSON 형식을 확인해 주세요.'); }
      if (!body || typeof body !== 'object' || Array.isArray(body)) throw new PersonalOsError(400, 'invalid_input', '객체가 필요합니다.');
    }
    const [group, id, action, d] = path; let result;
    if(group==='30days'&&method!=='GET'&&(request.headers.get('sec-fetch-site')==='cross-site'||request.headers.get('origin')&&request.headers.get('origin')!==url.origin))return json({error:{code:'origin_rejected',message:'허용되지 않는 요청입니다.'}},403);
    if(group==='30days' && id==='projects' && path.length===2 && method==='POST' && (request.headers.get('sec-fetch-site')==='cross-site'||request.headers.get('origin')&&request.headers.get('origin')!==url.origin))return json({error:{code:'origin_rejected',message:'허용되지 않는 요청입니다.'}},403);
    if (group === '30days') {
      const thirtyDays = createThirtyDaysStore(db, user.userId, { now: requestClock });
      if(url.search && (path.length===2 && ['today','projects'].includes(id)||path.length===3 && id==='projects'))throw new PersonalOsError(422,'invalid_input','지원하지 않는 필드입니다.');
      if (path.length===2 && id==='today' && method==='GET') {if(url.search)throw new PersonalOsError(422,'invalid_input','지원하지 않는 필드입니다.');result=await thirtyDays.today();}
      else if (path.length===2 && id==='projects' && method==='POST') result=await thirtyDays.createChallenge(body);
      else if (path.length===2 && id==='projects' && method==='GET') {if(url.search)throw new PersonalOsError(422,'invalid_input','지원하지 않는 필드입니다.');result=await thirtyDays.challenges();}
      else if (path.length===3 && id==='projects' && method==='GET') {if(url.search)throw new PersonalOsError(422,'invalid_input','지원하지 않는 필드입니다.');result=await thirtyDays.challenge(action);}
      else if (path.length === 2 && id === 'active' && method === 'GET') result = await thirtyDays.active();
      else if(path.length===4&&id==='projects'&&path[3]==='insights'&&method==='GET'){
        if([...url.searchParams.keys()].some(k=>!['period','base','include'].includes(k)||url.searchParams.getAll(k).length!==1))throw new PersonalOsError(422,'invalid_input','입력값을 확인해 주세요.');
        if(url.searchParams.has('include')&&url.searchParams.get('include')!=='record')throw new PersonalOsError(422,'invalid_input','입력값을 확인해 주세요.');
        result=await thirtyDays.insights(action,{period:url.searchParams.get('period')??'all',baseItemId:url.searchParams.get('base'),includeRecord:url.searchParams.get('include')==='record'});
      }
      else if(path.length===8&&id==='projects'&&path[3]==='day'&&path[5]==='items'&&path[7]==='miss'&&['PUT','DELETE'].includes(method)){
        if(url.search)throw new PersonalOsError(422,'invalid_input','입력값을 확인해 주세요.');
        result=method==='PUT'?await thirtyDays.putMiss(action,path[4],path[6],body):await thirtyDays.deleteMiss(action,path[4],path[6],body);
      }
      else if (path.length === 4 && id === 'projects' && action && path[3] === 'day' && method === 'GET') result = await thirtyDays.day(action, url.searchParams.get('date') ?? undefined, url.searchParams.has('historyDays') ? (/^\d+$/.test(url.searchParams.get('historyDays')) ? Number(url.searchParams.get('historyDays')) : NaN) : 4);
      else if (path.length === 4 && id === 'projects' && action && path[3] === 'reflections' && method === 'GET') {
        if ([...url.searchParams.keys()].some(key => !['from', 'to'].includes(key)) || [...url.searchParams.keys()].some(key => url.searchParams.getAll(key).length > 1)) throw new PersonalOsError(422, 'invalid_input', '날짜 범위를 확인해 주세요.');
        result = await thirtyDays.reflections(action, url.searchParams.get('from') ?? undefined, url.searchParams.get('to') ?? undefined);
      }
      else if (path.length === 4 && id === 'projects' && action && path[3] === 'items' && method === 'POST') result = await thirtyDays.createItem(action, body);
      else if (path.length === 5 && id === 'projects' && action && path[3] === 'weekly' && method === 'PUT') result = await thirtyDays.saveWeekly(action, path[4], body);
      else if (path.length === 5 && id === 'projects' && action && path[3] === 'reflections' && method === 'PUT') result = await thirtyDays.saveReflection(action, path[4], body);
      else if (path.length === 3 && id === 'items' && method === 'PATCH') result = await thirtyDays.updateItem(action, body);
      else if (path.length === 3 && id === 'items' && method === 'DELETE') result = await thirtyDays.archiveItem(action, body);
      else if (path.length === 4 && id === 'items' && path[3] === 'restore' && method === 'POST') result = await thirtyDays.restoreItem(action, body);
      else if (path.length === 5 && id === 'items' && path[3] === 'checks' && method === 'PUT') result = await thirtyDays.setCheck(action, path[4], body);
      else throw new PersonalOsError(404, 'not_found', '경로를 찾을 수 없습니다.');
    }
    else if (path.length === 2 && group === 'personal-os' && id === 'bootstrap') {
      if (method !== 'POST') throw new PersonalOsError(405, 'method_not_allowed', '초기화에는 POST를 사용해 주세요.');
      result = await store.bootstrap(body);
    }
    else if (group === 'projects') {
      if (path.length === 2 && method === 'PATCH') result = await store.updatePeriod(id, body);
      else if (path.length === 3 && action === 'day' && method === 'GET') result = await store.load(id, url.searchParams.get('date') ?? undefined);
      else if (path.length === 3 && action === 'experiment' && method === 'GET') result = await store.metadata(id);
      else if (path.length === 3 && action === 'tasks' && method === 'GET') result = await store.tasks(id, Object.fromEntries(url.searchParams));
      else if (path.length === 3 && action === 'tasks' && method === 'POST') result = await store.createTask(id, body);
      else if (path.length === 3 && action === 'habits' && method === 'GET') result = await store.habits(id);
      else if (path.length === 3 && action === 'habits' && method === 'POST') result = await store.createHabit(id, body);
      else if (path.length === 3 && action === 'habit-logs' && method === 'GET') result = await store.logs(id, url.searchParams.get('from'), url.searchParams.get('to'));
      else if (path.length === 4 && action === 'reflections' && method === 'PUT') result = await store.saveReflection(id, d, body);
      else if (path.length === 3 && action === 'recurrences' && method === 'GET') result = await store.recurrences(id);
      else if (path.length === 3 && action === 'recurrences' && method === 'POST') result = await store.createRecurrence(id, body);
      else if (path.length === 3 && action === 'occurrences' && method === 'POST') result = await store.materialize(id, body);
      else if (path.length === 3 && action === 'habit-records' && method === 'GET') result = await store.habitRecords(id, url.searchParams.get('from'), url.searchParams.get('to'));
      else if (path.length === 3 && action === 'insights' && url.searchParams.get('view') === 'weekly-reflection' && method === 'GET') result = await store.weeklyReflection(id, url.searchParams.get('weekStart'));
      else if (path.length === 3 && action === 'insights' && url.searchParams.get('view') === 'weekly-reflection' && method === 'PUT') result = await store.saveWeeklyReflection(id, body);
      else if (path.length === 3 && action === 'insights' && method === 'GET') result = await store.insights(id, url.searchParams.get('range') ?? '7');
      else throw new PersonalOsError(404, 'not_found', '경로를 찾을 수 없습니다.');
    } else if (group === 'tasks' && path.length === 2 && method === 'PATCH') result = await store.updateTask(id, body);
    else if (group === 'tasks' && path.length === 2 && method === 'DELETE') result = await store.deleteTask(id, body);
    else if (group === 'recurrences' && path.length === 2 && method === 'PATCH') result = await store.updateRecurrence(id, body);
    else if (group === 'habits' && path.length === 2 && method === 'PATCH') result = await store.updateHabit(id, body);
    else if (group === 'habits' && path.length === 4 && action === 'logs' && method === 'PUT') result = await store.setHabitLog(id, d, body);
    else if (group === 'decisions' && path.length === 2 && method === 'GET') result = await store.decision(id);
    else if (group === 'decisions' && path.length === 2 && method === 'PUT') result = await store.saveDecision(id, body);
    else throw new PersonalOsError(404, 'not_found', '경로를 찾을 수 없습니다.');
    return json(result);
  } catch (error) {
    if (error instanceof PersonalOsError || (Number.isInteger(error?.status) && typeof error?.code === 'string' && typeof error?.message === 'string')) return json({ error: { code: error.code, message: error.message } }, error.status, error.status === 405 ? { Allow: 'POST' } : {});
    return json({ error: { code: 'internal_error', message: '요청을 처리하지 못했습니다. 다시 시도해 주세요.' } }, 500);
  }
}
