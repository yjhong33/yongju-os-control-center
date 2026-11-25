// Request-local accounting only: never retain SQL, bind values, identities or query strings.
export function measureD1(db, record) {
  if (!db) return db;
  const originals = new WeakMap();
  const observe = result => { const n = result?.meta?.rows_read; if (Number.isFinite(n) && n >= 0) record(n); return result; };
  const statement = raw => {
    const wrapped = new Proxy(raw, { get(target, key) {
      if (key === 'bind') return (...args) => statement(target.bind(...args));
      if (key === 'first') return async column => { const result = observe(await target.all()); const row = result.results?.[0] ?? null; return column === undefined ? row : row?.[column] ?? null; };
      if (key === 'all' || key === 'run') return async (...args) => observe(await target[key](...args));
      const value = target[key]; return typeof value === 'function' ? value.bind(target) : value;
    } });
    originals.set(wrapped, raw); return wrapped;
  };
  return new Proxy(db, { get(target, key) {
    if (key === 'prepare') return sql => statement(target.prepare(sql));
    if (key === 'batch') return async statements => { const results = await target.batch(statements.map(s => originals.get(s) ?? s)); results.forEach(observe); return results; };
    if (key === 'withSession' && target.withSession) return (...args) => measureD1(target.withSession(...args), record);
    const value = target[key]; return typeof value === 'function' ? value.bind(target) : value;
  } });
}

export function budgetPath(path) {
  // Only static routes are emitted. In particular, mail ids/labels/URLs are never logged.
  if (path === '/api/home/bootstrap') return path;
  if (path === '/api/gmail/attention' || path === '/api/gmail/attention/summary') return path;
  if (path.startsWith('/api/gmail/attention/')) return '/api/gmail/attention/:operation';
  const templates = [
    '/api/life/30days/active', '/api/life/30days/projects/:id/day', '/api/life/projects/:id/day',
    '/api/life/projects/:id/insights', '/api/life/projects/:id/tasks', '/api/life/projects/:id/habits',
    '/api/life/projects/:id/reflections/:id', '/api/life/tasks/:id', '/api/life/habits/:id',
    '/api/life', '/api/tasks', '/api/weekly-concepts', '/api/calendar/events', '/api/calendar/events/:id',
    '/api/calendar/checks', '/api/weather', '/api/weather/daily', '/api/profile', '/api/display-settings',
    '/api/library', '/api/library/:id', '/api/goals', '/api/journal', '/api/project-modules',
    '/api/notion/items', '/api/notion/status', '/api/gmail/status', '/api/gmail/labels',
  ];
  for (const template of templates) {
    const pattern = '^' + template.replaceAll(':id', '[^/]+') + '$';
    if (new RegExp(pattern).test(path)) return template;
  }
  return '/api/other';
}
