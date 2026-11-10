const worker = 'yongju-os-private-trial';
export async function inspectUploadPreflight({accountId, token, fetchImpl = fetch, log = console.log}) {
  if (!/^[a-f0-9]{32}$/.test(accountId ?? '') || !token) throw Error('Preflight credentials missing');
  const base = `/accounts/${accountId}/workers`;
  async function inspect(path) {
    const response = await fetchImpl(`https://api.cloudflare.com/client/v4${path}`, {headers:{Authorization:`Bearer ${token}`}});
    let body;
    try { body = await response.json(); } catch { body = null; }
    const codes = (Array.isArray(body?.errors) ? body.errors : []).map(error => error?.code).filter(code => Number.isInteger(code) && code >= 1000 && code <= 999999);
    log(`CF_PREFLIGHT GET ${path.split('?')[0]} HTTP ${response.status}; codes=${codes.join(',') || 'none'}`);
    return {ok:response.ok && body?.success !== false, body};
  }
  const service = await inspect(`${base}/services/${worker}`);
  const script = service.body?.result?.default_environment?.script;
  const source = ['dash','api','wrangler'].includes(script?.last_deployed_from) ? script.last_deployed_from : 'other';
  log(`CF_PREFLIGHT last_deployed_from=${source}`);
  const environment = service.body?.result?.default_environment?.environment;
  if (source === 'dash' && /^[a-zA-Z0-9_-]{1,64}$/.test(environment ?? '')) {
    const env = `${base}/services/${worker}/environments/${environment}`;
    for (const path of [`${env}/bindings`, `${env}/routes?show_zonename=true`, `${base}/domains/records?page=0&per_page=5&service=${worker}&environment=${environment}`, `${env}/subdomain`, env, `${base}/scripts/${worker}/schedules`]) await inspect(path);
  }
  await inspect(`${base}/scripts/${worker}/secrets`);
}
