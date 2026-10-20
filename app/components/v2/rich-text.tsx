"use client";
import type { ReactNode } from "react";
import { reflowLessonText } from "@/lib/lam/lesson-reflow.mjs";

/**
 * Saved mail/material text shown safely: React text nodes only (no innerHTML), so scripts never run and no remote image
 * loads. A small markdown subset (tables, bold and emphasis stars, [text](https link) links, "##" headings, bullets) is understood
 * so stored text reads like the original instead of showing raw symbols. Shared by Lam lessons and the library detail.
 * UX-08: hard-wrapped prose lines are joined and blank runs become one paragraph gap (display only; see lesson-reflow.mjs).
 */
export default function RichText({ text }: { text: string }) {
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
