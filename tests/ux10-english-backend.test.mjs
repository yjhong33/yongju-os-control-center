import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createMigratedD1,applySqlFile} from './d1-test-helper.mjs';
import {createLibraryApi} from '../lib/library/library-api.mjs';
import {createLibraryRelationsApi} from '../lib/library/relations-api.mjs';
import {createLifeApi} from '../lib/life/life-api.mjs';
import {createJournalApi} from '../lib/life/journal-api.mjs';
import {validateLifeInput} from '../lib/life/life-data-store.mjs';
import {validateLibraryInput} from '../lib/library/library-store.mjs';
import {validateLamJournalInput} from '../lib/lam/lam-journal-store.mjs';
const noHangul=value=>assert.doesNotMatch(JSON.stringify(value),/[가-힣]/);
test('English validation keeps field names, original values, enums and actual study dates',()=>{
 for(const r of [validateLifeInput({type:'journal',title:'',occurredAt:'2026-02-30'}),validateLibraryInput({kind:'other',title:'',receivedOn:'2026-02-30'}),validateLamJournalInput({studyDate:'2026-02-30',topic:'',answer:'',quizScore:7})]){assert.equal(r.ok,false);noHangul(r.errors);}
 const raw={type:'project',title:'사용자 프로젝트 · Lam Onboarding',status:'active'};
 const valid=validateLifeInput(raw);assert.equal(valid.ok,true);assert.equal(valid.value.title,raw.title);assert.equal(valid.value.status,'active');
 const lam=validateLamJournalInput({studyDate:'2026-10-21',topic:'원문 수업 주제',answer:'사용자의 답변',dayNumber:12});assert.equal(lam.value.studyDate,'2026-10-21');assert.equal(lam.value.topic,'원문 수업 주제');assert.equal(lam.value.answer,'사용자의 답변');assert.equal(lam.value.dayNumber,12);
});
test('English server errors preserve existing status and machine code contracts',async()=>{
 const req=new Request('https://app.test/api/life');
 const life=await createLifeApi({getUser:async()=>null,getDb:async()=>null})(req);assert.equal(life.status,401);noHangul(await life.json());
 const library=await createLibraryApi({getUser:async()=>({userId:'owner'}),getDb:async()=>null})(new Request('https://app.test/api/library'));assert.equal(library.status,503);noHangul(await library.json());
 const journal=await createJournalApi({getUser:async()=>({userId:'owner'}),getDb:()=>({})})('DELETE',req);assert.equal(journal.status,405);const body=await journal.json();assert.equal(body.code,'DELETION_DISABLED');noHangul(body);
});
test('real library APIs round-trip Korean source text and user titles without rewriting stored content',async()=>{
 const h=createMigratedD1();try{
 const entries=JSON.parse(readFileSync(new URL('../drizzle/meta/_journal.json',import.meta.url))).entries;
 for(const e of entries.slice(1))applySqlFile(h.sqlite,new URL('../drizzle/'+e.tag+'.sql',import.meta.url));
 const user={userId:'owner-en',email:'owner@example.com'},options={getUser:async()=>user,getDb:async()=>h.binding},api=createLibraryApi(options),detail=createLibraryRelationsApi(options);
 const input={kind:'other',title:'원문 메일 제목 · 사용자가 정한 이름',receivedOn:'2026-10-21',body:'첫 문단\n\n퀴즈: 무엇인가?\n정답: 원문 보존\n<script>원문이며 실행하면 안 됨</script>',sourceRef:'https://example.com/원문',summary:'직접 작성한 요약'};
 const create=await api(new Request('https://app.test/api/library',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(input)}));assert.equal(create.status,201);const {item}=await create.json();
 const response=await detail(new Request('https://app.test/api/library/'+item.id)),read=await response.json();assert.equal(response.status,200);for(const k of ['title','body','summary','receivedOn','sourceRef','kind'])assert.equal(read.item[k],input[k]);
 const duplicate=await api(new Request('https://app.test/api/library',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(input)}));assert.equal(duplicate.status,409);const d=await duplicate.json();noHangul(d.error);assert.equal(d.duplicateId,item.id);
 const other=await createLibraryRelationsApi({...options,getUser:async()=>({userId:'other-user'})})(new Request('https://app.test/api/library/'+item.id));assert.equal(other.status,404);assert.equal((await other.json()).code,'not_found');
 const stored=h.sqlite.prepare('SELECT title,body,source_ref AS sourceRef FROM library_items WHERE id=?').get(item.id);assert.equal(stored.title,input.title);assert.equal(stored.body,input.body);assert.equal(stored.sourceRef,input.sourceRef);
 }finally{h.sqlite.close();}
});
