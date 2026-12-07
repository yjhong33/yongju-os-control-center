"use client";
import {useMemo,useState} from 'react';
import HomeHabitChecklist from '../components/v2/home/home-habit-checklist';
import HomeMomentum from '../components/v2/home/home-momentum';
import LocalInsights from '../components/v2/guest/local-insights';
import {useT} from '../components/v2/settings/preferences';
import {demoState,DEMO_ANCHOR} from '@/lib/guest/demo.mjs';
import '../components/v2/insight-editorial.css';
import '../components/v2/expressive-motion.css';

/** Actual product UI with isolated fictional input. No repository, API reader or persistent mutation. */
export default function StoryAppPreview({page}:{page:number}){
 const t=useT(),state=useMemo(()=>demoState(),[]),[checked,setChecked]=useState<string[]>(['demo-item-0']);
 const habits=state.items.map((item:{id:string;label:string})=>({id:item.id,label:item.label,done:checked.includes(item.id),missed:false}));
 return <div className="v2-root cf-app-preview" data-design="landscape" data-source="sample" data-preview-page={page} data-no-swipe="">
  <div className="cf-app-preview-label"><span>{page===0?t('Home','홈'):page===1?t('Pattern rhythm','패턴 리듬'):t('Finding your way back','다시 돌아오는 힘')}</span><span>{t('Example data','예시 데이터')}</span></div>
  {page===0?<>
   <HomeMomentum value={{done:checked.length,total:habits.length,title:t('Today’s habits','오늘의 실천'),href:'#onboarding-example-checklist'}}/>
   <div id="onboarding-example-checklist"><HomeHabitChecklist habits={habits} locked={false} onCheck={(id,done)=>setChecked(prev=>done?[...new Set([...prev,id])]:prev.filter(value=>value!==id))}/></div>
  </>:<LocalInsights key={page} state={state} days={30} today={DEMO_ANCHOR} example previewTopic={page===1?'trend':'recovery'}/>}
 </div>;
}
