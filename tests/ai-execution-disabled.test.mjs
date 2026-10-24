import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {runInNewContext} from 'node:vm';

test('D-016 execution route fails closed without reading secrets, storage or a provider', async()=>{
 const source=readFileSync(new URL('../app/api/ai-requests/[id]/run/route.ts',import.meta.url),'utf8');
 const compiled=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 let user=null;const exports={};
 runInNewContext(compiled,{exports,require(name){
  if(name==='next/server')return {NextResponse:{json:(body,init)=>new Response(JSON.stringify(body),init)}};
  if(name==='@/app/chatgpt-auth')return {getChatGPTUser:async()=>user};
  throw Error('Unexpected runtime dependency '+name);
 }});
 assert.equal((await exports.POST()).status,401);
 user={userId:'u'};
 const response=await exports.POST();assert.equal(response.status,410);
 assert.equal((await response.json()).code,'ai_execution_disabled');
});
