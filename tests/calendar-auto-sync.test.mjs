import test from 'node:test';
import assert from 'node:assert/strict';
import {createCalendarAutoSync,CALENDAR_SYNC_INTERVAL as interval} from '../lib/integrations/calendar-auto-sync.mjs';
const flush=()=>new Promise(resolve=>setImmediate(resolve));
function fixture(status={configured:true,state:'connected'}) {
 let time=Date.parse('2026-10-20T14:59:00Z'),id=0,reads=0,syncs=[],refreshes=0,fail=false,release;
 const timers=new Map(),doc=new EventTarget();doc.visibilityState='visible';
 const source={async status(){reads++;if(fail)throw Error('offline');return status;},async sync(...args){syncs.push(args);if(release)await new Promise(resolve=>release.resolve=resolve);}};
 const controller=createCalendarAutoSync({source,refreshed:()=>refreshes++,now:()=>time,clock:{setTimeout(fn,delay){timers.set(++id,{fn,at:time+delay});return id;},clearTimeout(id){timers.delete(id);}}});
 return {start:()=>controller.start(doc),async advance(ms){time+=ms;for(const [id,t] of [...timers])if(t.at<=time){timers.delete(id);t.fn();}await flush();},visible(value){doc.visibilityState=value?'visible':'hidden';doc.dispatchEvent(new Event('visibilitychange'));},stats:()=>({reads,syncs,refreshes,timers:timers.size}),fail:()=>fail=true,hold:()=>release={},release:()=>release.resolve()};
}
test('initial login view syncs immediately, then every five minutes; KST day rolls over',async()=>{
 const f=fixture(),stop=f.start();await flush();assert.equal(f.stats().syncs.length,1);assert.deepEqual(f.stats().syncs[0],['2026-10-13','2026-12-19']);
 await f.advance(interval-1);assert.equal(f.stats().syncs.length,1);await f.advance(1);assert.deepEqual(f.stats().syncs[1],['2026-10-14','2026-12-20']);assert.equal(f.stats().refreshes,2);stop();assert.equal(f.stats().timers,0);
});
test('hidden tabs pause; return catches up once; navigation does not repeat sync',async()=>{
 const f=fixture();let stop=f.start();await flush();stop();stop=f.start();await flush();assert.equal(f.stats().syncs.length,1);
 f.visible(false);await f.advance(interval*4);assert.equal(f.stats().syncs.length,1);f.visible(true);await flush();assert.equal(f.stats().syncs.length,2);stop();await f.advance(interval);assert.equal(f.stats().syncs.length,2);
});
test('unconnected, unconfigured, expired Calendar grant and app login failures never sync',async()=>{
 for(const status of [{configured:false,state:'not_connected'},{configured:true,state:'not_connected'},{configured:true,state:'error',failure:'calendar_auth_expired'}]){const f=fixture(status),stop=f.start();await flush();assert.equal(f.stats().syncs.length,0);stop();}
 const f=fixture();f.fail();const stop=f.start();await flush();await f.advance(interval);assert.equal(f.stats().refreshes,0);assert.equal(f.stats().syncs.length,0);stop();
});
test('long requests do not overlap and failures do not refresh saved views',async()=>{
 const f=fixture();f.hold();const stop=f.start();await flush();await f.advance(interval);assert.equal(f.stats().syncs.length,1);f.release();await flush();assert.equal(f.stats().refreshes,1);f.fail();await f.advance(interval);assert.equal(f.stats().refreshes,1);stop();
});
