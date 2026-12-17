import {Capacitor} from '@capacitor/core';
import {App} from '@capacitor/app';
import {Browser} from '@capacitor/browser';
import {Filesystem,Directory,Encoding} from '@capacitor/filesystem';
import {Share} from '@capacitor/share';
import {LocalNotifications} from '@capacitor/local-notifications';
import {Haptics,ImpactStyle} from '@capacitor/haptics';
import {ACCOUNT_URL,externalURL,reminderTime,REMINDER_ID,exportName,sameAppOrigin} from './policy.mjs';
import type {NativeBridge} from '../lib/native/bridge';

if(Capacitor.isNativePlatform()){
 const bridge:NativeBridge={
  async openWebAccount(){await Browser.open({url:ACCOUNT_URL});},
  async reminder(){
   const {notifications}=await LocalNotifications.getPending();
   const n=notifications.find(n=>n.id===REMINDER_ID),on=n?.schedule?.on;
   return on&&typeof on.hour==='number'&&typeof on.minute==='number'?`${String(on.hour).padStart(2,'0')}:${String(on.minute).padStart(2,'0')}`:null;
  },
  async setReminder(time,english){
   if(time===null){await LocalNotifications.cancel({notifications:[{id:REMINDER_ID}]});return;}
   const on=reminderTime(time);
   const permission=await LocalNotifications.requestPermissions();
   if(permission.display!=='granted')throw Error('permission_denied');
   // Same id replaces only this reminder. No exact-alarm entitlement or server push.
   await LocalNotifications.schedule({notifications:[{id:REMINDER_ID,title:'30 Days',body:english?'One small action for today.':'오늘의 작은 실천을 이어가 볼까요?',schedule:{on,repeats:true}}]});
  },
  async exportRecords(data,name){
   const filename=exportName(name);
   if(data.length>10*1024*1024)throw Error('export_too_large');
   const path=`exports/${Date.now()}-${filename}`;
   const {uri}=await Filesystem.writeFile({path,data,directory:Directory.Cache,encoding:Encoding.UTF8,recursive:true});
   await Share.share({title:'30 Days',files:[uri]});
   // Keep the current file for receiving apps; remove only stale exports next time.
   try{const {files}=await Filesystem.readdir({path:'exports',directory:Directory.Cache});for(const f of files){const timestamp=Number(f.name.split('-')[0]);if(Number.isFinite(timestamp)&&timestamp<Date.now()-86400000)await Filesystem.deleteFile({path:`exports/${f.name}`,directory:Directory.Cache});}}catch{/* Cache cleanup cannot undo a successful export. */}
  },
 };
 window.culioNative=bridge;window.dispatchEvent(new Event('culio-native-ready'));
 void App.addListener('appStateChange',({isActive})=>{if(isActive)window.dispatchEvent(new Event('culio-native-resume'));});
 document.addEventListener('click',event=>{
  const a=(event.target as Element|null)?.closest('a');if(!a||a.hasAttribute('download'))return;
  const u=new URL(a.href,location.href);
  if(sameAppOrigin(u.href,location.href)&&u.pathname==='/guest')return;
  event.preventDefault();event.stopImmediatePropagation();
  const safe=sameAppOrigin(u.href,location.href)&&u.pathname==='/auth/login'?ACCOUNT_URL:externalURL(a.href);if(safe)void Browser.open({url:safe}).catch(()=>{});
 },true);
 document.addEventListener('click',event=>{if((event.target as Element|null)?.closest('button[aria-pressed]'))void Haptics.impact({style:ImpactStyle.Light}).catch(()=>{});});
}
