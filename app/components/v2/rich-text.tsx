"use client";
import type { ReactNode } from "react";
import { reflowLessonText } from "@/lib/lam/lesson-reflow.mjs";

/**
 * Saved mail/material text shown safely: React text nodes only (no innerHTML), so scripts never run and no remote image
 * loads. A small markdown subset (tables, bold and emphasis stars, [text](https link) links, "##" headings, bullets) is understood
 * so stored text reads like the original instead of showing raw symbols. Shared by Lam lessons and the library detail.
 * UX-08: hard-wrapped prose lines are joined and blank runs become one paragraph gap (display only; see lesson-reflow.mjs).
 */
export default function RichText({ text, variant }: { text: string; variant?: "reading" }) {
  if (variant === "reading") return <ReadingText text={text} />;
  const lines = reflowLessonText(text).split("\n");
  const out: ReactNode[] = [];
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    if (/^\s*\|.*\|\s*$/.test(line)) {
      const rows: string[][] = [];
      for (; i < lines.length && /^\s*\|.*\|\s*$/.test(lines[i]); i += 1) {
        if (/^\s*\|[\s:|-]+\|\s*$/.test(lines[i])) continue; // separator row
        rows.push(lines[i].trim().slice(1, -1).split("|").map(cell => cell.trim()));
      }
      i -= 1;
      const [head, ...rest] = rows;
      out.push(<div key={`t${i}`} className="v2-lam-table-wrap"><table className="v2-lam-table"><thead><tr>{head.map((c, k) => <th key={k}><Inline text={c} /></th>)}</tr></thead><tbody>{rest.map((r, k) => <tr key={k}>{r.map((c, j) => <td key={j}><Inline text={c} /></td>)}</tr>)}</tbody></table></div>);
      continue;
    }
    const h = /^#{2,4}\s+(.+)$/.exec(line.trim());
    if (h) { out.push(<p key={i} className="v2-lam-text-h"><Inline text={h[1]} /></p>); continue; }
    const bullet = /^(\s*)[*-]\s+(.*)$/.exec(line);
    if (!line.trim()) { out.push(<span key={i} className="v2-lam-gap" aria-hidden="true" />); continue; }
    out.push(<p key={i} className="v2-lam-line" data-indent={line.match(/^\s*/)![0].length > 1 || undefined}>{bullet ? <>• <Inline text={bullet[2]} /></> : <Inline text={line.trim()} />}</p>);
  }
  return <div className="v2-lam-rich">{out}</div>;
}

/**
 * UX-27 reading layout for saved mail (library detail). Gmail import keeps only text (lib/gmail/content.mjs), so the
 * mail's headings, bold and boxes are gone; this rebuilds them from what the text still shows. Display only, every
 * character kept in order:
 *   "YONGJU · READING EDITION" (capitals)  → small eyebrow     first short line (+ a date line) → title (+ meta)
 *   "A · 오늘의 방향" / "2 · 시장"           → a new section card with its key and title
 *   "1. 오늘 약속은 세 건입니다."             → a bold numbered point   "• …" / "- …" → a list item ("label: value" bolds the label)
 *   "| a | b" rows (mail tables)             → a table                "────" → a divider       anything else → a paragraph
 */
function ReadingText({ text }: { text: string }) {
  const lines = reflowLessonText(text).split("\n").map(line => line.trim());
  type Card = { key: string | null; title: string | null; body: ReactNode[] };
  const cards: Card[] = [{ key: null, title: null, body: [] }];
  let list: ReactNode[] | null = null;
  let seenText = false;
  const push = (node: ReactNode) => { list = null; cards[cards.length - 1].body.push(node); };
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    if (!line) continue; // mail bullets come with blank lines between them; the next non-bullet ends the list
    if (/^\|.*\|/.test(line)) {
      const rows: string[][] = [];
      for (; i < lines.length && /^\|.*\|/.test(lines[i]); i += 1) {
        if (/^\|[\s:|-]+$/.test(lines[i])) continue;
        rows.push(lines[i].replace(/^\||\|$/g, "").split("|").map(cell => cell.trim()));
      }
      i -= 1;
      const width = Math.max(...rows.map(r => r.length));
      push(<div key={`t${i}`} className="v2-lam-table-wrap"><table className="v2-lam-table v2-read-table"><tbody>{rows.map((r, k) => <tr key={k}>{Array.from({ length: width }, (_, j) => j === 0 && width > 1 ? <th key={j} scope="row"><Inline text={r[j] ?? ""} /></th> : <td key={j}><Inline text={r[j] ?? ""} /></td>)}</tr>)}</tbody></table></div>);
      seenText = true; continue;
    }
    if (/^[-─━=_·•]{3,}$/.test(line)) { push(<hr key={i} className="v2-read-rule" />); continue; }
    const section = /^([A-Z]|[IVX]{1,4}|\d{1,2})\s*[·•|]\s+(.{1,48})$/.exec(line);
    if (section && !/[.!?。]$/.test(section[2])) { list = null; cards.push({ key: section[1], title: section[2], body: [] }); seenText = true; continue; }
    const md = /^#{1,4}\s+(.+)$/.exec(line);
    if (md) { list = null; cards.push({ key: null, title: md[1], body: [] }); seenText = true; continue; }
    const bullet = /^(?:[•·▪◦*-])\s+(.+)$/.exec(line);
    if (bullet) {
      const label = /^([^:：]{1,18})[:：]\s+(.+)$/.exec(bullet[1]);
      const item = <li key={i}>{label ? <><strong>{label[1]}:</strong> <Inline text={label[2]} /></> : <Inline text={bullet[1]} />}</li>;
      if (list) list.push(item);
      else { const items: ReactNode[] = [item]; push(<ul key={`l${i}`} className="v2-read-list">{items}</ul>); list = items; }
      seenText = true; continue;
    }
    const numbered = /^(\d{1,2})[.)]\s+(.+)$/.exec(line);
    if (numbered) { push(<p key={i} className="v2-read-point"><span className="v2-read-num">{numbered[1]}</span><span><Inline text={numbered[2]} /></span></p>); seenText = true; continue; }
    if (/^(?=.*[A-Z])[A-Z0-9 ·&/|-]{6,60}$/.test(line)) { push(<p key={i} className="v2-read-eyebrow">{line}</p>); continue; }
    if (!seenText && line.length <= 40 && cards.length === 1) {
      push(<p key={i} className="v2-read-title"><Inline text={line} /></p>);
      if (/^\d{4}[-.]\d{1,2}[-.]\d{1,2}/.test(lines[i + 1] ?? "")) { i += 1; push(<p key={`d${i}`} className="v2-read-meta">{lines[i]}</p>); }
      seenText = true; continue;
    }
    push(<p key={i} className="v2-read-p"><Inline text={line} /></p>);
    seenText = true;
  }
  return <div className="v2-read">{cards.filter(card => card.title || card.body.length).map((card, k) => (
    <section key={k} className="v2-read-card" data-intro={!card.title || undefined}>
      {card.title && <h3 className="v2-read-sec">{card.key && <span className="v2-read-key">{card.key}</span>}<Inline text={card.title} /></h3>}
      {card.body}
    </section>
  ))}</div>;
}

function Inline({ text }: { text: string }) {
  const parts: ReactNode[] = [];
  const pattern = /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)|\*\*([^*]+)\*\*|\*([^*\s][^*]*)\*/g;
  let last = 0; let m: RegExpExecArray | null; let k = 0;
  while ((m = pattern.exec(text))) {
    if (m.index > last) parts.push(text.slice(last, m.index));
    if (m[1]) parts.push(<a key={k++} href={m[2]} target="_blank" rel="noopener noreferrer nofollow">{m[1]}</a>);
    else parts.push(<strong key={k++}>{m[3] ?? m[4]}</strong>);
    last = pattern.lastIndex;
  }
  if (last < text.length) parts.push(text.slice(last));
  return <>{parts}</>;
}
