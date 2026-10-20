// YONGJU OS 개발 기록 (UX-02). Builds a read-only summary from files that exist in the repository: TASKS/*.md,
// docs/results/*.md and DECISIONS.md, plus a committed commit snapshot (CI checkouts are shallow, so `git log` there
// would be incomplete). No network, no tokens, no AI summarisation: titles and status lines are copied as written.
//   node scripts/build-dev-history.mjs            → lib/projects/dev-history.generated.json (also run by the build)
//   node scripts/build-dev-history.mjs --commits  → refresh lib/projects/dev-commits.snapshot.json from local git
import {readFile,readdir,writeFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root=fileURLToPath(new URL('../',import.meta.url));
const REPO='https://github.com/yjhong33/yongju-os-control-center';
const BRANCH='codex/mobile-deploy';
const blob=file=>`${REPO}/blob/${BRANCH}/${file}`;
const clip=(text,n)=>text.length>n?text.slice(0,n-1)+'…':text;
const clean=line=>line.replace(/^[-*\s]*/,'').replace(/^\*\*|\*\*$/g,'').replace(/\*\*/g,'').trim();

export function parseDoc(text){
 const lines=text.split('\n');
 const title=(lines.find(l=>/^#\s/.test(l))??'').replace(/^#\s+/,'').replace(/^(TASK|Task \d+|Codex Result Report)\s*[—-]\s*/,'').trim();
 const statusLine=lines.find(l=>/^\s*[-*]?\s*(상태|Status)\s*:/i.test(l));
 const status=statusLine?clean(statusLine.replace(/^\s*[-*]?\s*(상태|Status)\s*:\s*/i,'')):null;
 return {title,status:status?clip(status,140):null};
}

export function statusKind(status){
 if(!status)return 'unknown';
 if(/^(partial|in progress|in review|blocked)/i.test(status))return 'partial';
 if(/^(ready|proposed)/i.test(status))return 'planned';
 if(/^(done|completed)/i.test(status))return 'done';
 if(/완료/.test(status))return /미실행|대기|차단|남음|미완/.test(status)?'partial':'done';
 if(/진행|준비/.test(status))return 'partial';
 return 'unknown';
}

async function docs(dir,kind){
 const files=(await readdir(path.join(root,dir))).filter(f=>f.endsWith('.md')&&!/TEMPLATE/i.test(f)).sort();
 const out=[];
 for(const file of files){
  const rel=`${dir}/${file}`;const {title,status}=parseDoc(await readFile(path.join(root,rel),'utf8'));
  const date=/^(\d{4}-\d{2}-\d{2})/.exec(file)?.[1]??null;
  out.push({kind,file:rel,title:title||file,date,status,state:statusKind(status),url:blob(rel)});
 }
 return out;
}

export async function buildDevHistory(){
 const decisionsText=await readFile(path.join(root,'DECISIONS.md'),'utf8');
 const decisions=[...decisionsText.matchAll(/^##\s+(D-\d+)\s+(.+)$/gm)].map(m=>({id:m[1],title:m[2].trim(),url:blob('DECISIONS.md')}));
 let commits={generatedAt:null,items:[]};
 try{commits=JSON.parse(await readFile(path.join(root,'lib/projects/dev-commits.snapshot.json'),'utf8'));}catch{}
 return {
  source:{repository:REPO,branch:BRANCH},
  tasks:await docs('TASKS','task'),
  results:await docs('docs/results','result'),
  decisions,
  commits,
 };
}

export function readCommits(){
 const raw=execFileSync('git',['log','--format=%H%x1f%cs%x1f%s','HEAD'],{cwd:root,encoding:'utf8'});
 return raw.trim().split('\n').filter(Boolean).map(line=>{const [sha,date,subject]=line.split('\x1f');return {sha,date,subject:clip(subject,160),url:`${REPO}/commit/${sha}`};});
}

if(process.argv[1]===fileURLToPath(import.meta.url)){
 if(process.argv.includes('--commits')){
  const items=readCommits();
  await writeFile(path.join(root,'lib/projects/dev-commits.snapshot.json'),JSON.stringify({generatedAt:items[0]?.date??null,headAtSnapshot:items[0]?.sha??null,items},null,1)+'\n');
 }
 await writeFile(path.join(root,'lib/projects/dev-history.generated.json'),JSON.stringify(await buildDevHistory(),null,1)+'\n');
 console.log('dev history written');
}
