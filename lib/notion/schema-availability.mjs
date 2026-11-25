/** Exact missing-schema errors only. Never turn quota, permission, IO or parse failures into fallback reads. */
export function missingSchema(error, allowed) {
  const seen=new Set();
  for(let e=error;e&&!seen.has(e);e=e.cause) {
    seen.add(e);
    const match=typeof e.message==='string'&&/(?:no such (?:table|column):\s*|has no column named\s*)["'`]?([\w.]+)/i.exec(e.message);
    if(match && allowed.includes(match[1].replace(/^main\./,'').split('.').at(-1)))return true;
  }
  return false;
}
