// Only successful same-repository PR CI with the identical complete Git tree can supply a build.
// Download through GitHub's authenticated artifact API, whose digest is verified by gh.
import { execFileSync } from 'node:child_process';
import { readFileSync, appendFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
const exec = (cmd, args) => execFileSync(cmd,args,{encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim();
const repo = process.env.GITHUB_REPOSITORY;
if (repo !== 'yjhong33/yongju-os-control-center') throw Error('Unexpected repository');
const tree = exec('git',['rev-parse','HEAD^{tree}']);
const api = path => JSON.parse(exec('gh',['api',`repos/${repo}/${path}`]));
const runs = api('actions/workflows/personal-os-integration-ci.yml/runs?event=pull_request&status=success&per_page=20').workflow_runs;
let reused = false;
for (const run of runs) {
  if (run.head_repository?.full_name !== repo || run.path !== '.github/workflows/personal-os-integration-ci.yml') continue;
  const commit = api(`git/commits/${run.head_sha}`);
  if (commit.tree.sha !== tree) continue;
  const artifacts = api(`actions/runs/${run.id}/artifacts`).artifacts.filter(a => a.name === 'verified-worker' && !a.expired);
  if (artifacts.length !== 1) continue;
  const dir = mkdtempSync(join(tmpdir(),'verified-worker-'));
  try {
    exec('gh',['run','download',String(run.id),'--repo',repo,'--name','verified-worker','--dir',dir]);
    if (readFileSync(join(dir,'verified-tree.txt'),'utf8').trim() !== tree) throw Error('Artifact tree mismatch');
    const archive = join(dir,'verified-worker.tar.gz');
    const digest = createHash('sha256').update(readFileSync(archive)).digest('hex');
    if (readFileSync(join(dir,'verified-worker.sha256'),'utf8').split(/\s/)[0] !== digest) throw Error('Artifact checksum mismatch');
    const entries = exec('tar',['-tzf',archive]).split('\n');
    if (entries.some(e => !e.startsWith('dist/') || e.split('/').includes('..'))) throw Error('Unexpected archive path');
    exec('tar',['-xzf',archive]);
    appendFileSync(process.env.GITHUB_STEP_SUMMARY,`Verified build reused from CI run ${run.id}; tree ${tree}; SHA-256 ${digest}. No rebuild.\n`);
    reused = true;
  } finally { rmSync(dir,{recursive:true,force:true}); }
  break;
}
appendFileSync(process.env.GITHUB_OUTPUT,`reused=${reused}\n`);
console.log(reused ? 'Identical-source verified Worker restored.' : 'No matching verified build; full deployment validation remains required.');
