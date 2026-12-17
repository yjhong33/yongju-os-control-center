import {spawnSync} from 'node:child_process';
import {readFile,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
// Always rebuild the public edition: never package a stale owner build.
const generated=path.join(root,'lib/projects/dev-history.generated.json'),before=await readFile(generated);
const result=spawnSync('pnpm',['build'],{cwd:root,env:{...process.env,APP_EDITION:'friends'},stdio:'inherit'});
await writeFile(generated,before);
if(result.status!==0)process.exit(result.status??1);
await import('./package.mjs');
