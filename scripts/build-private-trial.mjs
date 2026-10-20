// Build-only bridge for a custom, fail-closed Worker entry. Vinext's prerender
// server expects its render handler as default; the deployed entry is restored
// in finally, before any deploy/test is permitted. No bypass exists at runtime.
import {spawnSync} from 'node:child_process';
import {readFile,writeFile,readdir,mkdir,copyFile} from 'node:fs/promises';
import {pathToFileURL,fileURLToPath} from 'node:url';
import path from 'node:path';
// Refresh the read-only 개발 기록 summary from repository files before bundling (no network, no git history needed).
await import('./build-dev-history.mjs').then(m=>m.buildDevHistory()).then(h=>writeFile('lib/projects/dev-history.generated.json',JSON.stringify(h,null,1)+'\n'));
if(!process.argv.includes('--reuse-build')) {
 const command=spawnSync(process.execPath,['scripts/run-framework.mjs','build'],{stdio:'inherit'});
 if(command.status!==0)process.exit(command.status??1);
}
const root=process.cwd(),entry=path.join(root,'dist/server/index.js'),deployed=await readFile(entry);
const files=await readdir('dist/server/_next/static');
const render=files.filter(f=>/^fetch-handler-.*\.js$/.test(f));
if(render.length!==1)throw Error('Expected one Vinext render entry');
// Vinext beta.5 emits this side-effect path relative to index.js even when
// fetch-handler is a lazy chunk. Correct its location, not its behavior.
const renderFile=path.join(root,'dist/server/_next/static',render[0]);
const renderCode=await readFile(renderFile,'utf8');
await writeFile(renderFile,renderCode.replace('import"./vinext-client-assets.js"','import"../../vinext-client-assets.js"'));

try {
 await writeFile(entry,`export {default} from './_next/static/${render[0]}';\n`);
 const vinextDir=path.dirname(fileURLToPath(import.meta.resolve('vinext')));
 const {prerenderApp}=await import(pathToFileURL(path.join(vinextDir,'build/prerender.js')));
 const {appRouter}=await import(pathToFileURL(path.join(vinextDir,'routing/app-router.js')));
 const {loadNextConfig,resolveNextConfig}=await import(pathToFileURL(path.join(vinextDir,'config/next-config.js')));
 const {privateShells}=await import('./prepare-private-shells.mjs');
 const config=await resolveNextConfig(await loadNextConfig(root),root);
 config.buildId=(await readFile(path.join(root,"dist/server/BUILD_ID"),"utf8")).trim();
 const routes=(await appRouter(path.join(root,'app'),config.pageExtensions)).filter(route=>Object.hasOwn(privateShells,route.pattern));
 if(routes.length!==Object.keys(privateShells).length)throw Error('Private route discovery mismatch');
 const result=await prerenderApp({routes,metadataRoutes:[],outDir:path.join(root,'dist/server/prerendered-routes'),manifestDir:path.join(root,'dist/server'),rscBundlePath:entry,config,mode:'default',concurrency:1});
 if(!result||result.routes.some(r=>r.status==='error'))throw Error('Private shell prerender incomplete');
} finally { await writeFile(entry,deployed); }
const {preparePrivateShells}=await import('./prepare-private-shells.mjs');
await preparePrivateShells();
