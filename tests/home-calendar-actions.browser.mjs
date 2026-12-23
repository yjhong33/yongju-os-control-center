import '../scripts/sites-env.mjs';
import assert from 'node:assert/strict';
import {oidcWorkerFixture} from './oidc-worker-fixture.mjs';
import {scope,emailScope} from '../lib/calendar/transport.mjs';
const {chromium}=await import(process.env.YONGJU_PLAYWRIGHT_PATH??'playwright');
const port=Number(process.env.YONGJU_UI_TEST_PORT??5402),origin=`http://127.0.0.1:${port}`;
const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const remote=new Map();let deletes=0,patches=0,browser,failDelete=false;
const h=await oidcWorkerFixture({origin,port,bindings:{TRIAL_EXTERNAL_MODE:'read_only',GOOGLE_CALENDAR_CLIENT_ID:'calendar-fixture',GOOGLE_CALENDAR_CLIENT_SECRET:'synthetic-only',GOOGLE_CALENDAR_REDIRECT_URI:origin+'/api/calendar/callback',CALENDAR_TOKEN_KEY:Buffer.alloc(32,9).toString('base64url')},outbound:async(url,options)=>{
 if(url==='https://oauth2.googleapis.com/token'&&new URLSearchParams(options.body).get('client_id')==='calendar-fixture')return Response.json({access_token:'synthetic-calendar',refresh_token:'synthetic-refresh',scope:scope+' '+emailScope});
 if(url==='https://www.googleapis.com/oauth2/v2/userinfo')return Response.json({email:'owner@gmail.com',verified_email:true});
 if(url.startsWith('https://www.googleapis.com/calendar/v3/calendars/')){const u=new URL(url),id=u.pathname.split('/')[6];
 if(options.method==='POST'){const e=JSON.parse(options.body);remote.set(e.id,{...e,etag:'"1"',organizer:{self:true}});return Response.json(remote.get(e.id));}
 if(options.method==='PATCH'){patches++;const e={...remote.get(id),...JSON.parse(options.body),etag:'"'+(patches+1)+'"'};remote.set(id,e);return Response.json(e);}
 if(options.method==='DELETE'){if(failDelete)return Response.json({error:'rejected'},{status:403});deletes++;assert.equal(options.headers.get('if-match'),remote.get(id).etag);assert.equal(u.searchParams.get('sendUpdates'),'none');remote.delete(id);return new Response(null,{status:204});}
 return id?(remote.has(id)?Response.json(remote.get(id)):Response.json({error:'gone'},{status:410})):Response.json({items:[...remote.values()]});}
 return null;
}});
async function seed(id,title,allDay=false){const r=await h.fetch('/api/calendar/events',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({intent:'manual_create',opId:'seed-'+id,eventId:id,title,allDay,start:allDay?today:today+'T09:00:00+09:00',end:allDay?new Date(Date.parse(today+'T00:00:00Z')+86400000).toISOString().slice(0,10):today+'T10:00:00+09:00',timeZone:'Asia/Seoul',sendUpdates:'none'})});assert.equal(r.status,201,await r.text());}
// Each event has one ⋯ menu (Edit event / Delete…).
const act=async(page,title,item)=>{await page.getByRole('button',{name:'Actions for '+title,exact:true}).click();await page.getByRole('menuitem',{name:item,exact:true}).click();};
try{
 await h.login();const begin=await h.fetch('/api/calendar/connect'),state=new URL(begin.headers.get('location')).searchParams.get('state');assert.equal((await h.fetch('/api/calendar/callback?code=synthetic&state='+state,{headers:{cookie:h.session()+'; yj_calendar_state='+state}})).status,303);
 browser=await chromium.launch({headless:true,executablePath:process.env.YONGJU_CHROMIUM_EXECUTABLE});
 for(const width of [1440,390]){
 const id='home'+width;await seed(id,'Synthetic '+width,width===390);
 const context=await browser.newContext({viewport:{width,height:900},isMobile:width===390,hasTouch:width===390}),page=await context.newPage();page.setDefaultTimeout(12000);
  // Labels below are English: the event editor follows the app language since 2026-11-25 (Korean by default).
  await context.addInitScript(()=>{try{localStorage.setItem('yj-prefs','{"english":true}')}catch{}});
 const ck=h.session().split(';')[0],eq=ck.indexOf('=');await context.addCookies([{name:ck.slice(0,eq),value:ck.slice(eq+1),domain:'127.0.0.1',path:'/',secure:true,httpOnly:true,sameSite:'Lax'}]);
 await page.goto(origin+'/');await act(page,'Synthetic '+width,'Edit event');
 const dialog=page.getByRole('dialog',{name:'Edit event'});await dialog.getByRole('textbox',{name:'Title',exact:true}).fill('Updated '+width);if(width===1440){await dialog.getByLabel('Start',{exact:true}).fill('15:30');assert.equal(await dialog.getByLabel('End',{exact:true}).inputValue(),'16:30');}await dialog.getByRole('button',{name:'Save',exact:true}).click();await dialog.waitFor({state:'hidden'}); // a confirmed save closes the editor (2026-11-25)
 assert.equal(remote.get(id).summary,'Updated '+width);if(width===1440)assert.equal(Date.parse(remote.get(id).end.dateTime)-Date.parse(remote.get(id).start.dateTime),3600000);
 await act(page,'Updated '+width,'Delete…');const confirm=page.getByRole('dialog',{name:'Delete event'});await confirm.getByText('Updated '+width,{exact:true}).waitFor();const bounds=await confirm.boundingBox();assert.ok(bounds.x>0&&bounds.y>0&&bounds.x+bounds.width<=width,"confirmation fits and is centered inside viewport");await page.screenshot({path:`/tmp/ux22-delete-${width}.png`,fullPage:true});await confirm.getByRole('button',{name:'Cancel',exact:true}).click();assert.equal(deletes,width===1440?0:1);
 await act(page,'Updated '+width,'Delete…');failDelete=true;await confirm.getByRole('button',{name:'Delete event',exact:true}).click();await confirm.getByRole('alert').waitFor();assert.ok(remote.has(id));await confirm.getByRole('button',{name:'Cancel',exact:true}).click();failDelete=false;
 await act(page,'Updated '+width,'Delete…');await confirm.getByRole('button',{name:'Delete event',exact:true}).click();await confirm.waitFor({state:'hidden'});await page.getByRole('button',{name:'Actions for Updated '+width,exact:true}).waitFor({state:'hidden'});assert.ok(!remote.has(id));
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);await context.close();
 }
 assert.equal(deletes,2);assert.equal(patches,2);console.log('PASS Home edit, all-day/timed delete, cancel, failure retention, cache refresh and no overflow at 1440/390; synthetic provider only.');
}finally{await browser?.close();await h.close();}
