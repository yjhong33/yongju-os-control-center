import {readFile, writeFile, mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import path from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url));
export async function prepareMobileDeploy({rootDir = root, accountId = process.env.CLOUDFLARE_ACCOUNT_ID} = {}) {
  if (!/^[a-f0-9]{32}$/.test(accountId ?? '')) throw Error('A confirmed Cloudflare account ID is required');
  const baseline = JSON.parse(await readFile(path.join(rootDir, 'scripts/mobile-deploy-schema.json'), 'utf8'));
  for (const [file, hash] of Object.entries(baseline)) {
    const actual = createHash('sha256').update(await readFile(path.join(rootDir, file))).digest('hex');
    if (actual !== hash) throw Error('Schema/migration changed: use a separately reviewed database deployment');
  }
  const {readdir} = await import('node:fs/promises');
  const entries = await readdir(path.join(rootDir, 'drizzle'), {recursive:true, withFileTypes:true});
  const files = entries.filter(e => e.isFile()).map(e => path.relative(rootDir, path.join(e.parentPath ?? e.path, e.name)).split(path.sep).join('/'));
  if (files.some(file => !Object.hasOwn(baseline, file))) throw Error('New migrations require a separately reviewed database deployment');
  const config = JSON.parse(await readFile(path.join(rootDir, 'dist/server/wrangler.json'), 'utf8'));
  if (config.name !== 'yongju-os-private-trial' || config.assets?.run_worker_first !== true || config.preview_urls !== false) throw Error('Unexpected Worker or authentication asset configuration');
  config.account_id = accountId;
  config.keep_vars = true;
  // Keep the existing remote non-secret runtime settings, including owner and connector modes.
  delete config.vars;
  delete config.env;
  if (config.routes?.length || config.route || config.triggers?.crons?.length) throw Error('Routes or scheduled triggers are outside this deployment');
  config.main = path.join(rootDir, 'dist/server/index.js');
  config.assets.directory = path.join(rootDir, 'dist/client');
  config.d1_databases = [{binding:'DB', database_name:'yongju-os-private-trial', database_id:'e04c7fec-66e9-439c-8c06-4ffd786b3bf1'}];
  const dir = path.join(rootDir, '.sites-runtime/mobile-deploy');
  await mkdir(dir, {recursive:true});
  const filename = path.join(dir, 'wrangler.json');
  await writeFile(filename, JSON.stringify(config, null, 2) + '\n', {mode:0o600});
  return filename;
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await prepareMobileDeploy();
  console.log('Existing trial Worker deployment config prepared. No secrets or database mutations.');
}
