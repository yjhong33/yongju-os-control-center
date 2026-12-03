import test from 'node:test';
import assert from 'node:assert/strict';
import {recordDiscovery} from '../lib/personal-os/record-discovery.mjs';
const today='2026-12-02',startDate='2026-11-01',endDate='2026-12-11';
const shift=n=>new Date(Date.parse(today+'T00:00:00Z')+n*864e5).toISOString().slice(0,10);
const row=(id,states)=>({itemId:id,label:id,byDate:Object.fromEntries(states.map((s,i)=>[shift(i-14),s]))});
const discover=items=>recordDiscovery({items,today,startDate,endDate});
test('strongest closed seven-day change carries exact observations and ignores today/future',()=>{
 const up=row('water',[...Array(7).fill('missed'),...Array(7).fill('done')]);up.byDate[today]='missed';up.byDate[shift(1)]='missed';
 const d=discover([up,row('walk',[...Array(7).fill('done'),...Array(7).fill('done')])]);
 assert.equal(d.itemId,'water');assert.equal(d.delta,100);assert.deepEqual([d.before.done,d.before.total,d.after.done,d.after.total],[0,7,7,7]);assert.equal(d.after.to,shift(-1));
});
test('missing, off and unknown days are never counted as misses; both windows need three observations',()=>{
 assert.equal(discover([row('new',[...Array(7).fill('off'),'done','done','unknown','off','future','unknown','off'])]),null);
 const d=discover([row('part',['missed','missed','missed','off','unknown','off','off','done','done','done','off','unknown','off','off'])]);assert.equal(d.delta,100);assert.equal(d.after.total,3);
});
test('sparse and short history cannot invent a weekday pattern or a previous week',()=>{
 assert.equal(recordDiscovery({items:[row('new',Array(14).fill('done'))],today,startDate:shift(-6),endDate}),null);
 assert.equal(discover([row('steady',Array(14).fill('done'))]),null);
});
test('a repeated weak weekday is grounded in at least two distinct occurrences and fourteen closed days',()=>{
 const byDate={};for(let n=1;n<=28;n++){const date=shift(-n);byDate[date]=new Date(date+'T00:00:00Z').getUTCDay()===5?'missed':'done';}
 const d=discover([{itemId:'water',label:'water',byDate}]);assert.equal(d.kind,'weekday');assert.equal(d.weekday,4);assert.equal(d.done,0);assert.equal(d.total,4);assert.equal(d.otherRate,100);
});
test('item-specific discoveries never borrow another habit and period end caps all evidence',()=>{
 const up=row('up',[...Array(7).fill('missed'),...Array(7).fill('done')]),steady=row('steady',Array(14).fill('done'));
 assert.equal(recordDiscovery({items:[up,steady],today,startDate,endDate,itemId:'steady'}),null);
 const d=recordDiscovery({items:[up],today,startDate:shift(-14),endDate:shift(-8)});assert.equal(d,null);
});

test('archived items cannot become the leading linked discovery',()=>{
 const up=row('retired',[...Array(7).fill('missed'),...Array(7).fill('done')]),steady=row('active',Array(14).fill('done'));
 assert.equal(recordDiscovery({items:[up,steady],today,startDate,endDate,activeItemIds:['active']}),null);
});

test('explicit comparison retains zero and small changes and never borrows another identity',async()=>{
 const {recordComparison}=await import('../lib/personal-os/record-discovery.mjs');
 const steady=row('steady',Array(14).fill('done')),up=row('up',[...Array(7).fill('missed'),...Array(7).fill('done')]);
 const zero=recordComparison({items:[up,steady],today,startDate,endDate,itemId:'steady'});assert.equal(zero.itemId,'steady');assert.equal(zero.delta,0);assert.equal(zero.before.rate,100);assert.equal(zero.after.rate,100);
 const small=row('small',[...Array(6).fill('done'),'missed',...Array(5).fill('done'),'missed','off']);assert.equal(recordComparison({items:[small],today,startDate,endDate,itemId:'small'}).delta,-3);
 assert.equal(recordComparison({items:[up],today,startDate,endDate,itemId:'steady'}),null);
 assert.equal(recordComparison({items:[steady],today,startDate,endDate,itemId:'steady',activeItemIds:[]}),null);
});
test('explicit comparison requires both closed windows and preserves off/unknown and period-end bounds',async()=>{
 const {recordComparison}=await import('../lib/personal-os/record-discovery.mjs');
 const sparse=row('sparse',[...Array(7).fill('off'),...Array(7).fill('done')]);assert.equal(recordComparison({items:[sparse],today,startDate,endDate,itemId:'sparse'}),null);
 const done=row('done',Array(14).fill('done'));done.byDate[today]='missed';
 assert.equal(recordComparison({items:[done],today,startDate:shift(-6),endDate,itemId:'done'}),null);
 const d=recordComparison({items:[done],today,startDate,endDate,itemId:'done'});assert.equal(d.after.to,shift(-1));assert.equal(d.after.done,7);
 assert.equal(recordComparison({items:[done],today,startDate,endDate:shift(-8),itemId:'done'}),null);
});
