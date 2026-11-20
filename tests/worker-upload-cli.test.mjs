import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {spawn} from 'node:child_process';
import {mkdtemp, writeFile, rm} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

test('pinned upload CLI reaches version creation for dashboard Worker without routes/domain access', {timeout:30000}, async () => {
  const root=fileURLToPath(new URL('../',import.meta.url));
  const dir=await mkdtemp(path.join(os.tmpdir(),'worker-upload-fixture-'));
  const calls=[];
  const server=http.createServer((request,response)=>{
    calls.push(`${request.method} ${request.url}`);
    response.setHeader('content-type','application/json');
    if(request.url.endsWith('/services/yongju-os-private-trial')) response.end(JSON.stringify({success:true,result:{default_environment:{environment:'production',script:{last_deployed_from:'dash',tag:'fixture'}}}}));
    else if(request.url.split('?')[0].endsWith('/versions')&&request.method==='POST') {response.statusCode=403;response.end(JSON.stringify({success:false,errors:[{code:10000,message:'synthetic version barrier'}]}));}
    else response.end(JSON.stringify({success:true,result:[]}));
  });
  try {
    await writeFile(path.join(dir,'index.js'),'export default {fetch(){return new Response("fixture")}}');
    await writeFile(path.join(dir,'wrangler.json'),JSON.stringify({name:'yongju-os-private-trial',account_id:'a'.repeat(32),main:'index.js',compatibility_date:'2026-05-01'}));
    await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
    const child=spawn(process.execPath,[path.join(root,'node_modules/wrangler-upload/bin/wrangler.js'),'versions','upload','--keep-vars','--config',path.join(dir,'wrangler.json')],{env:{...process.env,XDG_CONFIG_HOME:path.join(dir,'config'),WRANGLER_LOG_PATH:path.join(dir,'wrangler.log'),CI:'true',CLOUDFLARE_API_TOKEN:'synthetic-fixture',CLOUDFLARE_API_KEY:'',CLOUDFLARE_EMAIL:'',CLOUDFLARE_API_BASE_URL:`http://127.0.0.1:${server.address().port}`,WRANGLER_SEND_METRICS:'false'},stdio:'ignore'});
    const status=await new Promise((resolve,reject)=>{child.on('error',reject);child.on('close',resolve);});
    assert.equal(status,1); // The mock deliberately rejects POST; no real Cloudflare mutation occurs.
    assert.ok(calls.some(call=>call.startsWith('POST ')&&call.split('?')[0].endsWith('/versions')),JSON.stringify(calls));
    assert.equal(calls.some(call=>/routes|domains/.test(call)),false);
  } finally {server.close();await rm(dir,{recursive:true,force:true});}
});
