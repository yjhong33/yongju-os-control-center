"use client";
import Link from 'next/link';
import {usePrivateRead, PrivateReadState} from '../private-read';
import {weekRangeLabel, weekStartOf} from '@/lib/integrations/weekly-concept.mjs';

type Concept = {title:string;body:string};
export default function HomeWeeklyConcept({today}:{today:string}) {
  const week = weekStartOf(today);
  const read = usePrivateRead<{item:Concept|null}>(`/api/weekly-concepts?weekStart=${week}`);
  const item = read.data?.item;
  return <section className="v2-panel v2-weekly-card" aria-labelledby="home-weekly-heading">
    <h2 id="home-weekly-heading" className="v2-section-label" style={{margin:0}}>이번 주 컨셉 · {weekRangeLabel(week)}</h2>
    <PrivateReadState read={read} />
    {item && <>
      <p className="v2-h2" style={{margin:'8px 0 0',overflowWrap:'anywhere'}}>{item.title}</p>
      {item.body && <p className="v2-text" style={{margin:'6px 0 12px',whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{item.body}</p>}
    </>}
    {!read.loading && !read.error && read.data && !item && <p className="v2-meta" style={{margin:'6px 0'}}>이번 주에 기억하고 싶은 컨셉을 정해 보세요.</p>}
    <Link href={`/weekly?week=${week}`} className="v2-text-link" aria-label="이번 주 컨셉 열기">{item?'컨셉 수정하기':read.data && !read.error?'컨셉 작성하기':'컨셉 열기'} ›</Link>
  </section>;
}
