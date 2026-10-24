import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
test('built Worker routes account settings, fails explicitly without schema, then shares CAS settings across requests',async()=>{
 const h=await oidcWorkerFixture();try{
 assert.equal((await h.fetch('/api/display-settings')).status,401);
 assert.equal((await h.login()).status,303);
 await h.db().exec('DROP TABLE account_display_settings');
 const before=await h.fetch('/api/display-settings');assert.equal(before.status,503);assert.equal((await before.json()).code,'schema_required');
 const sql=readFileSync(new URL('../drizzle/0024_ux_18_account_display_settings.sql',import.meta.url),'utf8');await h.db().exec(sql);
 const get=async()=>{const r=await h.fetch('/api/display-settings');assert.equal(r.status,200);return (await r.json()).item;};
 const initial=await get();assert.equal(initial.version,0);
 const send=body=>h.fetch('/api/display-settings',{method:'PUT',headers:{'content-type':'application/json'},body:JSON.stringify(body)});
 const body={...initial,expectedVersion:initial.version,sectionOrder:['needs-attention','today','next-actions']};delete body.version;
 const saved=await send(body);assert.equal(saved.status,200);assert.equal((await saved.json()).item.version,1);
 assert.deepEqual((await get()).sectionOrder,body.sectionOrder);
 assert.equal((await send(body)).status,409);
 const stored=(await h.db().prepare("SELECT payload,version FROM account_display_settings WHERE user_id='owner@example.test'").first());
 await assert.rejects(h.db().exec(sql),/already exists|table account_display_settings/i);
 assert.deepEqual(await h.db().prepare("SELECT payload,version FROM account_display_settings WHERE user_id='owner@example.test'").first(),stored,'rerun leaves the saved settings intact');
 assert.equal((await h.fetch('/api/display-settings',{method:'PUT',headers:{'content-type':'application/json','origin':'https://attacker.example'},body:JSON.stringify({...body,expectedVersion:1})})).status,403);
 }finally{await h.close();}
});
