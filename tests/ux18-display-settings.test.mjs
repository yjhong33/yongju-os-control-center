import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { createMigratedD1, applySqlFile } from './d1-test-helper.mjs';
import { createDisplaySettingsApi, defaultAppearance } from '../lib/life/display-settings-api.mjs';
function setup(displaySettings=true){const h=createMigratedD1();const journal=JSON.parse(readFileSync(new URL('../drizzle/meta/_journal.json',import.meta.url),'utf8'));for(const {tag} of journal.entries.slice(1).filter(entry=>entry.tag!=='0024_ux_18_account_display_settings'))applySqlFile(h.sqlite,new URL(`../drizzle/${tag}.sql`,import.meta.url));if(displaySettings)applySqlFile(h.sqlite,new URL('../drizzle/0024_ux_18_account_display_settings.sql',import.meta.url));
 const insert=h.sqlite.prepare("INSERT INTO life_projects(id,user_id,title,status,created_at,updated_at) VALUES(?,?,?,'active',?,?)");for(const [pid,owner]of [['a','u'],['b','u'],['x','other']])insert.run(pid,owner,pid,pid,pid);
 let owner='u';const api=createDisplaySettingsApi({getUser:()=>owner?{userId:owner}:null,getDb:()=>h.binding});return {...h,user:value=>owner=value,call:async(method='GET',body)=>{const r=await api(new Request('https://app.local/api/display-settings',{method,...(body?{body:JSON.stringify(body),headers:{'Content-Type':'application/json'}}:{})}));return {status:r.status,...await r.json()};}};}
const value=(item,extra={})=>({...item,expectedVersion:item.version,...extra,version:undefined});
test('pending SQL applies to a new database and an existing schema without changing rows; duplicate run is rejected',()=>{
 const sql=readFileSync(new URL('../drizzle/0024_ux_18_account_display_settings.sql',import.meta.url),'utf8');
 const fresh=new DatabaseSync(':memory:');try{fresh.exec(sql);assert.ok(fresh.prepare("SELECT name FROM sqlite_schema WHERE type='table' AND name='account_display_settings'").get());fresh.prepare("INSERT INTO account_display_settings VALUES('u','{}',1,'now')").run();assert.throws(()=>fresh.exec(sql),/already exists/);assert.deepEqual({...fresh.prepare('SELECT user_id,payload,version,updated_at FROM account_display_settings').get()},{user_id:'u',payload:'{}',version:1,updated_at:'now'});}finally{fresh.close();}
 const existing=setup(false);try{const before=existing.sqlite.prepare('SELECT id,user_id,title,status FROM life_projects ORDER BY id').all();existing.sqlite.exec(sql);assert.deepEqual(existing.sqlite.prepare('SELECT id,user_id,title,status FROM life_projects ORDER BY id').all(),before);const tableCount=existing.sqlite.prepare("SELECT count(*) AS n FROM sqlite_schema WHERE type='table' AND name='account_display_settings'").get().n;assert.equal(tableCount,1);assert.throws(()=>existing.sqlite.exec(sql),/already exists/);assert.deepEqual(existing.sqlite.prepare('SELECT id,user_id,title,status FROM life_projects ORDER BY id').all(),before);}finally{existing.sqlite.close();}
});
test('account shared persistence, exact order validation, CAS, stable appearance, reset and isolation',async()=>{const h=setup();try{
 const initial=await h.call();assert.equal(initial.status,200);assert.deepEqual(initial.item.projectOrder,['a','b']);assert.deepEqual(initial.item.projectAppearance.a,defaultAppearance('a'));
 const input=value(initial.item,{projectOrder:['b','a']});const saved=await h.call('PUT',input);assert.equal(saved.status,200,JSON.stringify(saved));assert.deepEqual((await h.call()).item.projectOrder,['b','a']);assert.equal((await h.call('PUT',input)).status,409);
 for(const order of [['a','a'],['a'],['a','x']])assert.equal((await h.call('PUT',value(saved.item,{projectOrder:order}))).status,400);
 const race=await Promise.all([1,2].map(()=>h.call('PUT',value(saved.item))));assert.deepEqual(race.map(r=>r.status).sort(),[200,409]);
 h.user('other');assert.deepEqual((await h.call()).item.projectOrder,['x']);h.user(null);assert.equal((await h.call()).status,401);h.user('u');const latest=(await h.call()).item;const reset=await h.call('PUT',{expectedVersion:latest.version,reset:true});assert.deepEqual(reset.item.projectOrder,['a','b']);
 }finally{h.sqlite.close();}});
test('archive/restore preserves position and new project appends; unavailable schema is explicit',async()=>{const h=setup();try{let item=(await h.call()).item;await h.call('PUT',value(item,{projectOrder:['b','a']}));h.sqlite.exec("UPDATE life_projects SET archived_at='now' WHERE id='b'");item=(await h.call()).item;assert.deepEqual(item.projectOrder,['a']);assert.equal((await h.call('PUT',value(item))).status,200);h.sqlite.exec("UPDATE life_projects SET archived_at=NULL WHERE id='b'; INSERT INTO life_projects(id,user_id,title,status,created_at,updated_at) VALUES('c','u','c','active','c','c')");assert.deepEqual((await h.call()).item.projectOrder,['b','a','c']);}finally{h.sqlite.close();}const missing=setup(false);try{assert.equal((await missing.call()).code,'schema_required');}finally{missing.sqlite.close();}});
test('appearance validates ownership and presets independently from module links; conflicting membership rolls back',async()=>{const h=setup();try{
 const item=(await h.call()).item;
 for(const projectAppearance of [{x:{iconPreset:'book',colorPreset:'blue'}},{a:{iconPreset:'patent',colorPreset:'blue'}},{a:{iconPreset:'book',colorPreset:'random'}}])assert.equal((await h.call('PUT',value(item,{projectAppearance}))).status,400);
 const saved=await h.call('PUT',value(item,{projectAppearance:{a:{iconPreset:'book',colorPreset:'rose'}}}));assert.equal(saved.item.projectAppearance.a.iconPreset,'book');
 const reset=await h.call('PUT',{expectedVersion:saved.item.version,reset:true});assert.equal(reset.item.projectAppearance.a.iconPreset,'book');assert.equal(reset.item.projectAppearance.a.colorPreset,'rose');
 const original=h.binding.batch.bind(h.binding);h.binding.batch=async statements=>{h.sqlite.exec("UPDATE life_projects SET archived_at='racing' WHERE id='b'");return original(statements);};
 assert.equal((await h.call('PUT',value(reset.item))).status,409);h.binding.batch=original;assert.equal((await h.call()).item.version,2);
 }finally{h.sqlite.close();}});


 test('default scenic symbols vary by project without changing explicitly saved choices',()=>{
 const symbols=new Set(Array.from({length:20},(_,i)=>defaultAppearance(`project-${i}`).iconPreset));
 assert.ok(symbols.size>=8);assert.deepEqual(defaultAppearance('stable'),defaultAppearance('stable'));
 });
