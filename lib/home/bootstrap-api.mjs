import { createLifeApi } from '../life/life-api.mjs';
import { createTasksApi } from '../life/tasks-api.mjs';
import { createWeeklyConceptApi, currentWeek } from '../life/weekly-concept-api.mjs';
import { createGmailApi } from '../gmail/api.mjs';
import { handlePersonalOsRequest } from '../personal-os/http.mjs';
import { isIsoDate, kstToday } from '../personal-os/model.mjs';

const json = (body, status = 200) => Response.json(body, {
  status, headers: { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' },
});

/** Compose existing GET handlers in-process. No HTTP subrequests, provider transport or credentials. */
export function createHomeBootstrapApi({ getUser, getDb, now = Date.now }) {
  return async request => {
    const user = await getUser();
    if (!user?.userId) return json({ ok: false, code: 'unauthenticated' }, 401);
    if (request.method !== 'GET') return json({ ok: false, code: 'method_not_allowed' }, 405);
    const url = new URL(request.url), instant = Number(now());
    const date = url.searchParams.get('date') ?? kstToday(new Date(instant));
    const names=['life','tasks','attention','week','thirtyDays'];
    const selected=url.searchParams.has('sections')?url.searchParams.get('sections').split(','):names;
    if (!isIsoDate(date) || [...url.searchParams.keys()].some(key => !['date','sections'].includes(key)) || url.searchParams.getAll('date').length > 1 || url.searchParams.getAll('sections').length>1 || !selected.length || new Set(selected).size!==selected.length || selected.some(key=>!names.includes(key))) {
      return json({ ok: false, code: 'invalid_contract' }, 400);
    }
    const weekStart = currentWeek(Date.parse(`${date}T00:00:00+09:00`));
    // Capture verified identity once; every existing handler still applies its own owner predicates.
    const deps = { getUser: async () => user, getDb, now: () => instant };
    const internal = path => new Request(new URL(path, url.origin));
    const read = async (handler, path) => {
      const response = await handler(internal(path));
      const body = await response.json();
      if (!response.ok) {
        const candidate = body?.code ?? body?.error?.code;
        const code = typeof candidate === 'string' && /^[a-z][a-z0-9_]{0,79}$/.test(candidate)
          ? candidate : response.status === 401 ? 'unauthenticated' : response.status >= 500 ? 'storage_unavailable' : 'section_unavailable';
        throw { status: response.status, code };
      }
      return body;
    };
    const personal = async r => handlePersonalOsRequest(r, {
      getUser: deps.getUser, db: await getDb(), now: () => new Date(instant),
    });
    const result = { ok: true, life: null, tasks: null, attention: null, week: null, thirtyDays: null, errors: {} };
    let unauthorized = false;
    const section = async (key, load) => {
      if(!selected.includes(key))return;
      try { result[key] = await load(); }
      catch (error) {
        if (error?.status === 401) unauthorized = true;
        result.errors[key] = error?.code ?? 'storage_unavailable';
      }
    };
    await Promise.all([
      section('life', () => read(createLifeApi(deps), '/api/life?view=home')),
      section('tasks', () => read(createTasksApi(deps), '/api/tasks?status=open')),
      section('attention', () => read(createGmailApi({
        ...deps, getConfig: () => ({}), getTransport: () => ({}),
      }), '/api/gmail/attention?range=week&status=open&category=all&limit=5')), // this week only (2026-11-25)
      section('week', () => read(createWeeklyConceptApi(deps), `/api/weekly-concepts?weekStart=${weekStart}`)),
      section('thirtyDays', async () => {
        let active;
        try { active = await read(personal, '/api/life/30days/active'); }
        catch (error) { if (error.status === 404 && error.code === 'not_found') return null; throw error; }
        const day = await read(personal, `/api/life/30days/projects/${encodeURIComponent(active.experiment.id)}/day?date=${date}`);
        return { active, day };
      }),
    ]);
    return unauthorized ? json({ ok: false, code: 'unauthenticated' }, 401) : json(result);
  };
}
