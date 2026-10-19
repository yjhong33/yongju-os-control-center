import { StatusBadge, type BadgeTone } from "./components/v2/ui";

type BriefingItem = { type: string; id: string; title: string; detail: string; href: string };

/** Full date-ordered list (지연 → 오늘 → 내일) kept as a secondary area under the v2 home focus card. */
export default function HomeBriefing({ overdue, today, tomorrow }: { overdue: BriefingItem[]; today: BriefingItem[]; tomorrow: BriefingItem[] }) {
  const groups: Array<{ label: string; tone: BadgeTone; items: BriefingItem[] }> = [
    { label: "지연", tone: "danger", items: overdue },
    { label: "오늘", tone: "deadline", items: today },
    { label: "내일", tone: "neutral", items: tomorrow },
  ];
  return <div className="v2-section" id="due-title">
    {groups.map(group => <div key={group.label}>
      <p className="v2-section-label" style={{ margin: "6px 0 2px" }}>{group.label} <span className="v2-meta v2-num">{group.items.length}</span></p>
      {group.items.length === 0 && <p className="v2-meta" style={{ margin: "4px 0 8px" }}>{group.label === "지연" ? "날짜가 지난 미완료 목표가 없습니다." : `${group.label}로 기록된 목표·메모·학습이 없습니다.`}</p>}
      {group.items.map(item => <a key={item.id} href={item.href} className="v2-row">
        <StatusBadge tone={group.tone}>{group.label}</StatusBadge>
        <span className="v2-row-main"><span className="v2-text" style={{ display: "block" }}>{item.title}</span><span className="v2-meta">{item.detail}</span></span>
      </a>)}
    </div>)}
  </div>;
}
