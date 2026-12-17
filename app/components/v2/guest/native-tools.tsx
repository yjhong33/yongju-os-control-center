"use client";
import {useEffect,useState} from 'react';
import {Bell} from 'lucide-react';
import {nativeBridge} from '@/lib/native/bridge';
import {usePrefs,useT} from '../settings/preferences';
export default function NativeTools(){
 const t=useT(),{english}=usePrefs(),[time,setTime]=useState('20:00'),[enabled,setEnabled]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
 useEffect(()=>{let live=true;void nativeBridge().then(b=>b.reminder()).then(value=>{if(live){setEnabled(Boolean(value));if(value)setTime(value);}}).catch(()=>{if(live)setError(english?'Could not load reminders. Try again.':'알림을 불러오지 못했어요. 다시 시도해 주세요.');});return()=>{live=false;};},[english]);
 const save=async(next:boolean)=>{setBusy(true);setError('');try{await(await nativeBridge()).setReminder(next?time:null,english);setEnabled(next);}catch{setError(t('Could not save. Check notification settings and try again.','저장하지 못했어요. 알림 설정을 확인하고 다시 시도해 주세요.'));}finally{setBusy(false);}};
 return <section className="v2-panel culio-card"><div className="culio-card-head"><h2><Bell size={18}/>{t('Daily reminder','매일 알림')}</h2><button type="button" className="v2-btn v2-btn-ghost" aria-pressed={enabled} disabled={busy} onClick={()=>void save(!enabled)}>{enabled?t('Turn off','끄기'):t('Turn on','켜기')}</button></div><form className="culio-form" onSubmit={e=>{e.preventDefault();void save(true);}}><div className="culio-reminder-actions"><label>{t('Time','시간')}<input type="time" required value={time} disabled={busy} onChange={e=>setTime(e.target.value)}/></label><button type="submit" className="v2-btn v2-btn-primary" disabled={busy||!time}>{t('Save','저장')}</button></div></form>{error&&<p role="alert">{error}</p>}</section>;
}
