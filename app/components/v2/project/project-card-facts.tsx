"use client";
import type { ReactNode } from "react";
import { ListTodo, ArrowRight, Files } from "lucide-react";
import { useT } from "../settings/preferences";
import ProjectCardProgress,{type CardPeriod} from "./project-card-progress";

/** All project summaries follow the same reading order, including empty states. */
export default function ProjectCardFacts({ status, next, materials, notes, action, period, progressHref, projectName }: { period?:CardPeriod|null;progressHref?:string;projectName?:string;action?:ReactNode; status: ReactNode; next?: string | null; materials?: number; notes?: number }) {
 const t = useT();
 return <span className="v2-project-facts">
  <span className="v2-project-fact" data-fact="status"><ListTodo size={14} aria-hidden="true"/><span className="v2-num">{status}</span></span>
  <span className="v2-project-fact" data-fact="next"><ArrowRight size={14} aria-hidden="true"/><span>{next || t("Set the next task", "다음 할 일 정하기")}</span></span>
  {(materials !== undefined || notes !== undefined) && <span className="v2-project-fact v2-meta" data-fact="resources"><Files size={14} aria-hidden="true"/><span>{t(`${materials ?? 0} materials · ${notes ?? 0} notes`, `자료 ${materials ?? 0}개 · 메모 ${notes ?? 0}개`)}</span></span>}
  <ProjectCardProgress period={period} href={progressHref} compact={!!progressHref} projectName={projectName}/>
  {action}
 </span>;
}
