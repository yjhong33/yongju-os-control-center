"use client";
import Link from 'next/link';
import { Compass } from "@phosphor-icons/react/ssr";
import {Pencil} from 'lucide-react';
import {usePrivateRead, PrivateReadState} from '../private-read';
import {weekRangeLabel, weekStartOf} from '@/lib/integrations/weekly-concept.mjs';

type Concept = {title:string;body:string};
/** 이번 주 컨셉: the saved title and body are the content; editing lives on /weekly behind a small icon (44px target). */
export default function HomeWeeklyConcept({today}:{today:string}) {
  const week = weekStartOf(today);
  const read = usePrivateRead<{item:Concept|null}>(`/api/weekly-concepts?weekStart=${week}`);
  const item = read.data?.item;
  const empty = !read.error && read.data && !item;
  return <section className="v2-panel v2-weekly-card v2-tinted v2-role-week" aria-labelledby="home-weekly-heading">
    <div className="v2-weekly-card-head">
      <h2 id="home-weekly-heading" className="v2-section-label v2-sec-title"><span className="v2-sec-glyph" data-tone="peach" aria-hidden="true"><Compass size={15} weight="duotone" /></span>This week <span className="v2-meta v2-num" style={{fontWeight:400}}>{weekRangeLabel(week)}</span></h2>
      <Link href={`/weekly?week=${week}`} className="v2-icon-btn" aria-label="Open this week’s theme" title={item?'Edit theme':'Write a theme'}><Pencil size={16} aria-hidden="true" /></Link>
    </div>
    <PrivateReadState read={read} />
    {item && <>
      <p className="v2-weekly-title">{item.title}</p>
      {item.body && <p className="v2-weekly-body">{item.body}</p>}
    </>}
    {empty && <p className="v2-meta" style={{margin:0}}>Set a theme to keep in mind this week.</p>}
  </section>;
}
