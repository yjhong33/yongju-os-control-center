"use client";
import { useT } from "@/app/components/v2/settings/preferences";
import { addDays } from "@/lib/personal-os/model.mjs";
import Link from 'next/link';
import { Compass } from "@phosphor-icons/react/ssr";
import {Pencil} from 'lucide-react';
import {usePrivateRead, PrivateReadState} from '../private-read';
import {weekRangeLabel, weekStartOf} from '@/lib/integrations/weekly-concept.mjs';
import ProjectSwatch from '../project/project-swatch';

/** Related projects shown beside the theme (2026-11-24): at most two, small labels that open the project. */
export const WEEKLY_PROJECT_LIMIT = 2;

type Concept = {title:string;body:string;projectIds?:string[]};
/** 이번 주 컨셉: the saved title and body are the content; editing lives on /weekly behind a small icon (44px target). */
const projectLabel = (p: {id:string;title:string}) => <Link key={p.id} href={`/projects?id=${encodeURIComponent(p.id)}`} className="v2-weekly-project" aria-label={`Related project: ${p.title}`}><ProjectSwatch projectId={p.id} size={11} /><span>{p.title}</span></Link>;

export default function HomeWeeklyConcept({today, projects = []}:{today:string; projects?: Array<{id:string;title:string}>}) {
  const t = useT();
  const week = weekStartOf(today);
  const read = usePrivateRead<{item:Concept|null}>(`/api/weekly-concepts?weekStart=${week}`);
  const item = read.data?.item;
  const empty = !read.error && read.data && !item;
  const linked = (item?.projectIds ?? []).map(id => projects.find(p => p.id === id)).filter((p): p is {id:string;title:string} => Boolean(p)).slice(0, WEEKLY_PROJECT_LIMIT);
  return <section className="v2-panel v2-weekly-card v2-tinted v2-role-week" aria-labelledby="home-weekly-heading">
    <div className="v2-weekly-card-head">
      <h2 id="home-weekly-heading" className="v2-section-label v2-sec-title"><span className="v2-sec-glyph" data-tone="peach" aria-hidden="true"><Compass size={15} weight="duotone" /></span>{t("This week", "이번 주")} <span className="v2-meta v2-num" style={{fontWeight:400}}>{weekRangeLabel(week)}</span></h2>
      <Link href={`/weekly?week=${week}`} className="v2-icon-btn" aria-label="Open this week’s theme" title={item?'Edit theme':'Write a theme'}><Pencil size={16} aria-hidden="true" /></Link>
    </div>
    <ol className="home-week-dial" aria-label={t("This week, today highlighted", "이번 주 · 오늘 강조")}>
      {["월", "화", "수", "목", "금", "토", "일"].map((label, index) => {
        const date = addDays(week, index);
        return <li key={date}><Link href={`/calendar?date=${date}`} aria-current={date === today ? "date" : undefined} aria-label={`${date}${date === today ? " · 오늘" : ""}`}><span>{label}</span><b>{Number(date.slice(8))}</b></Link></li>;
      })}
    </ol>
    <PrivateReadState read={read} />
    {item && <>
      {/* One project sits beside the title; two get their own row below, side by side and filling it (2026-11-24). */}
      <div className="v2-weekly-title-row">
        <p className="v2-weekly-title">{item.title}</p>
        {linked.length === 1 && projectLabel(linked[0])}
      </div>
      {linked.length > 1 && <div className="v2-weekly-projects-row">{linked.map(projectLabel)}</div>}
      {item.body && <p className="v2-weekly-body">{item.body}</p>}
    </>}
    {empty && <p className="v2-meta" style={{margin:0}}>{t("No theme yet.", "아직 이번 주 테마가 없어요")}</p>}
  </section>;
}
