// Friends' build guard: fail if owner-only text reached any bundle of an APP_EDITION=friends build.
// Run after `APP_EDITION=friends pnpm build`; scripts/friends-deploy.mjs runs it before every upload.
import {readdir,readFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
// Short markers of the owner's surveys, decision title and header name. Server-only Gmail classifier rules are generic and allowed.
const MARKERS=['Yongju Hong','Lam Research','LAM RESEARCH','삼성디스플레이','출원','우선심사','yongju5138'];
export async function checkFriendsBundle(dir=path.join(root,'dist')){
 const hits=[];
 for(const entry of await readdir(dir,{recursive:true,withFileTypes:true})){
  if(!entry.isFile()||!/\.(m?js|html|json|rsc|shell|css)$/.test(entry.name))continue;
  const file=path.join(entry.parentPath??entry.path,entry.name),text=await readFile(file,'utf8');
  for(const m of MARKERS)if(text.includes(m))hits.push(`${path.relative(root,file)}: ${m}`);
 }
 const app=await readFile(path.join(dir,'client/_private_shell/home.shell'),'utf8').catch(()=>'');
 if(!app.includes('30 Days'))hits.push('home shell does not carry the friends brand (was it built with APP_EDITION=friends?)');
 return hits;
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const hits=await checkFriendsBundle();
 if(hits.length){console.error('Owner-only content found in the friends build:\n'+hits.join('\n'));process.exit(1);}
 console.log('Friends bundle check passed: no owner-only markers.');
}
