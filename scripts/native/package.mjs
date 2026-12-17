import {cp,mkdir,readFile,writeFile,rm,readdir,access} from 'node:fs/promises';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {checkFriendsBundle} from '../friends-bundle-check.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..'),native=path.join(root,'native'),out=path.join(native,'www');
const hits=await checkFriendsBundle(path.join(root,'dist'));if(hits.length)throw Error('Unsafe public build: '+hits.join(', '));
let shell=await readFile(path.join(root,'dist/client/_private_shell/guest.shell'),'utf8');
if(!shell.includes('data-private-shell-loading')||!shell.includes('/guest-assets/')||shell.includes('/_next/static/'))throw Error('Expected a data-free public guest shell');
// Vinext emits a modulepreload for its erased CSS-only scenery module. The stylesheet
// remains real. Remove only that known dead hint, never a required script/import.
for(const match of shell.matchAll(/<link\b[^>]*rel="modulepreload"[^>]*>/g)){
 const href=match[0].match(/href="([^"]+)"/)?.[1];if(!href?.startsWith('/guest-assets/'))continue;
 try{await access(path.join(root,'dist/client/_guest_public',href.slice('/guest-assets/'.length)));}
 catch{if(!/^\/guest-assets\/chunks\/scenery-[\w-]+\.js$/.test(href)||!shell.includes('/guest-assets/css/scenery.'))throw Error('Missing native preload: '+href);shell=shell.replace(match[0],'');}
}
await rm(out,{recursive:true,force:true});await mkdir(out,{recursive:true});
await cp(path.join(root,'dist/client/_guest_public'),path.join(out,'guest-assets'),{recursive:true});
// Exact public presentation folders; no dist/server, private shells, RSC files or source maps.
for(const name of ['fonts','scenes','onboarding','favicon.svg','app-icon-192.png','app-icon-512.png','app-icon-maskable-192.png','app-icon-maskable-512.png'])await cp(path.join(root,'public',name),path.join(out,name),{recursive:true});
const boot=`<script>document.documentElement.dataset.runtime='native';if(location.pathname==='/')history.replaceState(null,'','/guest'+location.search);</script><script type="module" src="/native-runtime.js"></script>`;
const csp=`<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-src 'none'">`;
await writeFile(path.join(out,'index.html'),shell.replace('<head>','<head>'+csp+boot).replace(/<link[^>]*rel="manifest"[^>]*>/g,''));
const {build}=await import(pathToFileURL(path.join(native,'node_modules/esbuild/lib/main.js')));
await build({entryPoints:[path.join(native,'runtime.ts')],bundle:true,format:'esm',target:['safari15','chrome105'],outfile:path.join(out,'native-runtime.js'),minify:true});
for(const file of await readdir(out,{recursive:true}))if(/\.(rsc|map|shell|sqlite|db)$/.test(file)||file.includes('_private'))throw Error('Unsafe native artifact: '+file);
await writeFile(path.join(out,'native-build.json'),JSON.stringify({edition:'friends',entry:'/guest',version:JSON.parse(await readFile(path.join(native,'package.json'),'utf8')).version,dirty:spawnSync('git',['status','--porcelain'],{cwd:root,encoding:'utf8'}).stdout.trim().length>0,source:spawnSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).stdout.trim()},null,2));
console.log('Bundled offline native app:',out);
