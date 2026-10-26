// Lam 수업 메일 → 화면 구역 (UX-02). Pure text parsing of a saved lesson (library item title + body); never invents content.
// Subject form seen in the user's mail: "[용주 Lam 데일리 스터디] 2026-10-02 | Day 8 | 온도와 반응속도·막질",
// "[용주 Lam 데일리 스터디 보강] 2026-10-01 | Day 7 | …", "[용주 Lam 스터디] 2026-09-26 | Day 1 증착 장비와 가스 이동".
// Sections: "## 8. 퀴즈", "## 정답·해설", "## 11. 피드백" … (markdown from Gmail plain text) or the same words as plain lines.

const validLessonDate=value=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&Number.isFinite(Date.parse(value+'T00:00:00Z'))&&new Date(value+'T00:00:00Z').toISOString().slice(0,10)===value;
const SUBJECT = /(\d{4}-\d{2}-\d{2})\s*\|\s*Day\s*(\d{1,3})\s*(?:\|\s*)?(.*)$/i;

/** @param {string} title */
export function parseLessonTitle(title) {
  const text = String(title ?? "").trim();
  const supplement = /보강|수정|정정/.test(text.split("]")[0] ?? "");
  const m = SUBJECT.exec(text);
  const loose = /Day\s*(\d{1,3})/i.exec(text);
  return {
    lessonDate: validLessonDate(m?.[1]) ? m[1] : null,
    day: m ? Number(m[2]) : loose ? Number(loose[1]) : null,
    topic: (m?.[3] ?? "").trim() || null,
    relation: supplement ? "supplement" : "original",
  };
}

/** Heading kind from its text. */
export function sectionKind(heading) {
  if (/정답|해설/.test(heading)) return "answers";
  if (/퀴즈|quiz|복습 문제/i.test(heading)) return "quiz";
  if (/피드백/.test(heading)) return "feedback";
  if (/심화|참고|자료/.test(heading)) return "resources";
  return "lesson";
}

const HEADING = /^(#{1,4})\s+(.+)$|^((?:\d{1,2}\.\s+)?(?:정답·해설|정답과 해설|정답|퀴즈|피드백|선택 심화|오늘의 완료 기준|필수 암기|핵심 개념|오늘의 목표)[^\n]{0,40})$/;

/**
 * @param {string} body
 * @returns {{ sections: Array<{heading: string|null, kind: string, text: string}>, meta: object|null, structured: boolean }}
 */
export function parseLessonBody(body) {
  const lines = String(body ?? "").replace(/\r\n?/g, "\n").split("\n");
  let meta = null;
  // The mail ends with a one-line JSON progress record; keep it as metadata, not lesson text.
  for (let i = lines.length - 1; i >= 0 && i >= lines.length - 5; i -= 1) {
    const line = lines[i].trim();
    if (line.startsWith("{") && line.endsWith("}")) {
      try { meta = JSON.parse(line); lines.splice(i, 1); } catch { /* not JSON: keep as text */ }
      break;
    }
  }
  const sections = [];
  let current = { heading: null, kind: "lesson", text: [] };
  let found = 0;
  for (const raw of lines) {
    const line = raw.trimEnd();
    const m = HEADING.exec(line.trim());
    // Level-1 "# 제목" is the lesson title, not a section boundary.
    if (m && !(m[1] && m[1].length === 1)) {
      if (current.text.join("").trim() || current.heading) sections.push(current);
      const heading = (m[2] ?? m[3]).replace(/\*/g, "").trim();
      current = { heading, kind: sectionKind(heading), text: [] };
      found += 1;
    } else current.text.push(m && m[1]?.length === 1 ? m[2] : line);
  }
  if (current.text.join("").trim() || current.heading) sections.push(current);
  // "### 3-1" style sub-headings inside a lesson block stay with their parent kind.
  const merged = sections.map(s => ({ heading: s.heading, kind: s.kind, text: s.text.join("\n").replace(/\n{3,}/g, "\n\n").trim() }));
  return { sections: merged, meta, structured: found > 0 };
}

/**
 * Join lessons (library learning sheets) and study records by explicit Day number only.
 * Same-Day mails are all kept (원본·보강 relation shown), never de-duplicated by title or date.
 */
export function buildLessonIndex(materials, entries) {
  const lessons = (materials ?? []).map(original => {
    let item={...original};
    try{const meta=JSON.parse(item.summary??'null');if(meta?.version===1&&meta.sourceKind==='morning_diary_lam_section'){
      item={...item,lessonDate:validLessonDate(meta.lessonDate)?meta.lessonDate:null,dayNumber:Number.isSafeInteger(meta.dayNumber)&&meta.dayNumber>0?meta.dayNumber:null,gmailReceivedAt:meta.receivedAt,gmailMessageId:meta.sourceMessageId,sourceKind:meta.sourceKind,sourceHeading:meta.sourceHeading,sectionKey:meta.sectionKey,completeness:meta.completeness,sourceAttachmentId:meta.sourceAttachmentId,sourceSlide:meta.sourceSlide,relatedGmailMessageId:meta.relatedGmailMessageId??null,relationCandidateMessageId:meta.relationCandidateMessageId??null,sameBody:meta.duplicateContent??false,relatedLibraryId:meta.relatedLibraryId??null,gmailRelation:meta.relationKind??(meta.relatedGmailMessageId?'supplement':'original')};
    }}catch{/* Legacy plain-text summaries retain their display fields. */}
    delete item.summary;
    const parsed=parseLessonTitle(item.title);
    return { ...item, lessonDate:validLessonDate(item.lessonDate)?item.lessonDate:parsed.lessonDate,day:item.dayNumber??parsed.day,topic:item.topic??parsed.topic,
      relation:item.gmailRelation?(item.gmailRelation==='original'?'original':'supplement'):parsed.relation,
      deliveryKind:/^\s*(?:fw|fwd|전달)\s*:/i.test(item.title)?'forward':item.gmailRelation==='update'?'revision':item.gmailRelation==='supplement'?'supplement':item.sameBody?'resend':'original',
      receivedAt:item.gmailReceivedAt??null,relatedGmailMessageId:item.relatedGmailMessageId??null };
  });
  const byDay = new Map();
  for (const lesson of lessons) if (lesson.day !== null) byDay.set(lesson.day, [...(byDay.get(lesson.day) ?? []), lesson]);
  return lessons.map(lesson => ({
    ...lesson,
    date: lesson.lessonDate ?? lesson.receivedOn,
    siblings: lesson.day === null ? [] : (byDay.get(lesson.day) ?? []).filter(other => other.id !== lesson.id).map(other => ({ id: other.id, relation: other.relation, title: other.title, gmailMessageId:other.gmailMessageId??null, relatedGmailMessageId:other.relatedGmailMessageId??null })),
    records: lesson.day === null ? [] : (entries ?? []).filter(entry => entry.dayNumber === lesson.day),
  }));
}
