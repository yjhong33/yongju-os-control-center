import {createGuestImportApi} from '../lib/guest/import-api.mjs';
import {createWeatherDailyApi} from '../lib/weather/daily-api.mjs';
import {createCalendarChecksApi} from '../lib/calendar/checks-api.mjs';
import {createLocalEventsApi} from '../lib/calendar/local-events-api.mjs';
import {createHomeBootstrapApi} from '../lib/home/bootstrap-api.mjs';
import {handlePersonalOsRequest} from '../lib/personal-os/http.mjs';
import {createGrantSyncApi} from '../lib/projects/grant-sync.mjs';
import {createDisplaySettingsApi} from '../lib/life/display-settings-api.mjs';
import {createLamJournalApi} from '../lib/lam/journal-api.mjs';
import {createTasksApi} from '../lib/life/tasks-api.mjs';
import {createPatentReviewApi} from '../lib/projects/patent-review-api.mjs';
// This module imports business APIs only: no next/*, React, UI or render handler.
import {createLamReviewApi} from '../lib/projects/lam-review-api.mjs';
import {createLifeApi} from '../lib/life/life-api.mjs';
import {createLibraryApi} from '../lib/library/library-api.mjs';
import {createLibraryConfirmationApi,libraryJson} from '../lib/library/confirmation-api.mjs';
import {createProjectExecutionApi} from '../lib/life/project-execution-api.mjs';
import {createGoalsApi} from '../lib/life/goals-api.mjs';
import {createWeeklyConceptApi} from '../lib/life/weekly-concept-api.mjs';
import {createWeatherApi} from '../lib/weather/api.mjs';
import {readNotionHttpBody,createNotionHttpApi} from '../lib/notion/http-api.mjs';
import {runtimeTransport} from '../lib/notion/server-transport.mjs';
import {createJournalApi} from '../lib/life/journal-api.mjs';
import {createCalendarApi} from '../lib/calendar/api.mjs';
import {runtimeGoogle} from '../lib/calendar/transport.mjs';
import {createPersonalExportHandler} from '../lib/records/personal-export.mjs';
import {createPersonalImportHandler} from '../lib/records/personal-import.mjs';
import {createTestDataApi} from '../lib/records/provenance.mjs';
import {createGmailApi} from '../lib/gmail/api.mjs';
import {runtimeGmail} from '../lib/gmail/transport.mjs';
import {createProjectModuleApi} from '../lib/projects/project-module-api.mjs';
import {createProjectMailActionsApi} from '../lib/projects/project-mail-actions-api.mjs';
import {createProjectProgramApi} from '../lib/projects/program-api.mjs';
import {createOnboardingApi} from '../lib/onboarding/onboarding-api.mjs';
import {createProfileApi} from '../lib/profile/profile-api.mjs';
import {createItemIconsApi} from '../lib/personal-os/item-icons-api.mjs';
import {IS_FRIENDS} from '../lib/app-edition.mjs';
import {createPushApi} from '../lib/push/push-api.mjs';
export async function privateApi(request,env,user) {
 const path=new URL(request.url).pathname;
 if(path==='/api/account/guest-import')return createGuestImportApi({getUser:async()=>user,getDb:()=>env.DB})(request);
 if(path==='/api/onboarding')return createOnboardingApi({getUser:async()=>user,getDb:()=>env.DB})(request);
 if(path==='/api/life/item-icons')return createItemIconsApi({getUser:async()=>user,getDb:()=>env.DB})(request);
 if(path==='/api/profile'||path==='/api/profile/invite'||path==='/api/profile/photo')return createProfileApi({getUser:async()=>user,getDb:()=>env.DB,env})(request);
 // Friends' build: the owner's project modules (dev log, LAM, patent) are not offered there.
 if(IS_FRIENDS&&path==='/api/project-modules'&&['GET','HEAD'].includes(request.method))return Response.json({ok:true,links:[]},{headers:{'Cache-Control':'private, no-store'}});
 if(IS_FRIENDS&&/^\/api\/(?:project-modules|lam-onboarding|patent-schedule)(?:\/|$)/.test(path))return Response.json({ok:false,code:'not_available'},{status:404,headers:{'Cache-Control':'private, no-store'}});
 // 고비 알림 (2026-12-08): this person's devices only; both editions.
 if(path==='/api/push/key'||path==='/api/push/subscription')return createPushApi({getUser:async()=>user,getDb:()=>env.DB,env})(request);
 if(path==='/api/weather/daily')return createWeatherDailyApi({getUser:async()=>user,getDb:()=>env.DB})(request);
 if(path==='/api/calendar/checks')return createCalendarChecksApi({getUser:async()=>user,getDb:()=>env.DB})(request);
 if(path.startsWith('/api/calendar/local/'))return createLocalEventsApi({getUser:async()=>user,getDb:()=>env.DB})(request);
 if(path==='/api/home/bootstrap')return createHomeBootstrapApi({getUser:async()=>user,getDb:()=>env.DB})(request);
 // Personal OS is private local data; identity is supplied only by the verified gateway.
 if (/^\/api\/life\/(?:30days(?:\/.*)?|personal-os\/bootstrap|projects\/[^/]+(?:\/(?:day|experiment|tasks|habits|habit-logs|habit-records|reflections\/[^/]+|insights|recurrences|occurrences))?|habits\/[^/]+(?:\/logs\/[^/]+)?|tasks\/[^/]+|decisions\/[^/]+|recurrences\/[^/]+)$/.test(path)) return handlePersonalOsRequest(request,{getUser:async()=>user,db:env.DB});
 const mode=env.TRIAL_EXTERNAL_MODE;
 const syntheticWrites=mode==='synthetic_write';
 const manualNotionWrites=mode==='manual_notion_write';
 const syntheticCalendarWrites=syntheticWrites||env.TRIAL_CALENDAR_MODE==='synthetic_write';
 // Notion keeps its existing mode/allowlist. The separately approved Calendar
 // create path requires manual intent and verified grants; other writes stay gated.
 const notionReadOnly=!(syntheticWrites||manualNotionWrites);
 const manualCalendarCreate=true,manualCalendarEdit=true; // User-approved explicit manual create/update/delete only; Notion mode is unchanged.
 const calendarReadOnly=!(syntheticCalendarWrites||manualCalendarCreate);
 let manualRequest=false;
 if(manualCalendarCreate&&path==='/api/calendar/events'&&request.method==='POST'){try{manualRequest=(await readNotionHttpBody(request.clone())).intent==='manual_create';}catch{/* Invalid input stays closed. */}}
 if(manualCalendarEdit&&/^\/api\/calendar\/events\/[^/]+$/.test(path)&&request.method==='PATCH'){try{manualRequest=(await readNotionHttpBody(request.clone())).intent==='manual_update';}catch{/* Invalid input stays closed. */}}
 if(manualCalendarEdit&&/^\/api\/calendar\/events\/[^/]+$/.test(path)&&request.method==='DELETE'){try{manualRequest=(await readNotionHttpBody(request.clone())).intent==='manual_delete';}catch{/* Invalid input stays closed. */}}
 if(path==='/api/account/export') return createPersonalExportHandler({getUser:async()=>user,getDb:()=>env.DB})(request);
 if(path==='/api/account/import') return createPersonalImportHandler({getUser:async()=>user,getDb:()=>env.DB})(request);
 if(path==='/api/account/test-data') return createTestDataApi({getUser:async()=>user,getDb:()=>env.DB})(request);
 if((notionReadOnly&&path==='/api/notion/outbox/apply')||(!syntheticCalendarWrites&&!manualRequest&&path.startsWith('/api/calendar/events')&&!['GET','HEAD'].includes(request.method))) return Response.json({ok:false,code:'read_only_connection'},{status:403});
 const deps={getUser:async()=>user,getDb:()=>env.DB,getTransport:({ownerId})=>{const t=runtimeTransport(env,ownerId);return notionReadOnly?{...t,writeFields:[],patchProperties:async()=>{throw new Error('permission_error');}}:t;}};
 if(path==='/api/display-settings')return createDisplaySettingsApi(deps)(request);
 if(path==='/api/patent-schedule'||path.startsWith('/api/patent-schedule/'))return createPatentReviewApi(deps)(request);
 if(path==='/api/lam-onboarding'||path.startsWith('/api/lam-onboarding/'))return createLamReviewApi(deps)(request);
 if(path==='/api/lam-journal'||path.startsWith('/api/lam-journal/'))return createLamJournalApi(deps)(request);
 if(path==='/api/tasks')return createTasksApi(deps)(request);
 if(/^\/api\/life\/journal\/[^/]+$/.test(path)&&!path.endsWith('/archived')){if(!['PATCH','DELETE'].includes(request.method))return Response.json({code:'method_not_allowed'},{status:405});return createJournalApi({...deps,retireStandaloneNotes:true})(request.method,request,{params:Promise.resolve({id:decodeURIComponent(path.split('/').at(-1))})});}
 if(path==='/api/life') return createLifeApi({...deps,retireStandaloneNotes:true})(request);
 if(path==='/api/library') return createLibraryApi(deps)(request);
 const confirmationPath=/^\/api\/library\/([^/]+)\/confirm$/.exec(path);
 if(confirmationPath){let id;try{id=decodeURIComponent(confirmationPath[1]);}catch{return libraryJson({ok:false,code:'invalid_contract'},400);}return createLibraryConfirmationApi(deps)(request,{params:Promise.resolve({id})});}
 if(path==='/api/projects'||path.startsWith('/api/projects/'))return createProjectExecutionApi(deps)(request);
 if(path==='/api/project-modules'||path.startsWith('/api/project-modules/'))return createProjectModuleApi(deps)(request);
 if(path==='/api/project-mail-actions'||path.startsWith('/api/project-mail-actions/'))return createProjectMailActionsApi(deps)(request);
 if(path==='/api/project-programs/notion')return createGrantSyncApi({...deps,getToken:()=>env.NOTION_API_TOKEN})(request);
 if(path==='/api/project-programs'||path.startsWith('/api/project-programs/'))return createProjectProgramApi({...deps,getDiscoveryConfig:()=>({key:env.BIZINFO_API_KEY})})(request);
 if(path==='/api/gmail'||path.startsWith('/api/gmail/'))return createGmailApi({...deps,getTransport:()=>runtimeGmail(env),getSource:()=>"google_remote",getConfig:()=>({clientId:env.GMAIL_CLIENT_ID,clientSecret:env.GMAIL_CLIENT_SECRET,tokenKey:env.GMAIL_TOKEN_KEY,redirectUri:env.GMAIL_REDIRECT_URI})})(request);
 if(path.startsWith('/api/goals/'))return createGoalsApi(deps)(request);
 if(path==='/api/weekly-concepts')return createWeeklyConceptApi(deps)(request);
 if(path==='/api/weather'||path.startsWith('/api/weather/'))return createWeatherApi(deps)(request);
 if(path==='/api/notion'||path.startsWith('/api/notion/'))return createNotionHttpApi(deps)(request);
 if(path==='/api/calendar'||path.startsWith('/api/calendar/'))return createCalendarApi({...deps,getTransport:()=>runtimeGoogle(env),getConfig:()=>({clientId:env.GOOGLE_CALENDAR_CLIENT_ID,clientSecret:env.GOOGLE_CALENDAR_CLIENT_SECRET,key:env.CALENDAR_TOKEN_KEY,readOnly:calendarReadOnly,trialSyntheticOnly:true,manualCreate:manualCalendarCreate,manualEdit:manualCalendarEdit,redirectUri:env.GOOGLE_CALENDAR_REDIRECT_URI})})(request);
 return null;
}
