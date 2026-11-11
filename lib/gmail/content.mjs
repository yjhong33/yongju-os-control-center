import { parseLessonTitle } from "../lam/lesson-parse.mjs";

const utf8 = new TextDecoder();
const decodeBase64Url = value => {
  if (typeof value !== "string" || value.length > 400_000) return "";
  try { return utf8.decode(Uint8Array.from(Buffer.from(value, "base64url"))); } catch { return ""; }
};

export function decodeEntities(value) {
  return value.replace(/&(#x[\da-f]+|#\d+|amp|lt|gt|quot|apos|nbsp);/gi, (whole, entity) => {
    const key = entity.toLowerCase();
    if (key === "amp") return "&";
    if (key === "lt") return "<";
    if (key === "gt") return ">";
    if (key === "quot") return '"';
    if (key === "apos" || key === "#39") return "'";
    if (key === "nbsp") return " ";
    const n = key.startsWith("#x") ? parseInt(key.slice(2),16) : Number(key.slice(1));
    return Number.isFinite(n) && n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : whole;
  });
}

/** HTML becomes inert plain text; no browser HTML rendering, CSS, remote images, or script execution. */
export function htmlToSafeText(html) {
  return decodeEntities(String(html ?? "")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<(script|style|template|svg|iframe|object|embed|head|noscript|form|button|input|video|audio)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, " ")
    .replace(/<(img|source|link|meta|base)\b[^>]*>/gi, " ")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|section|article|header|footer|h[1-6]|li|tr|table|ul|ol|blockquote)\s*>/gi, "\n")
    .replace(/<li\b[^>]*>/gi, "\n• ")
    .replace(/<t[dh]\b[^>]*>/gi, "  |  ")
    .replace(/<[^>]{0,2000}>/g, " ")
    .replace(/\u00a0/g, " ")
    .replace(/[\t ]+\n/g, "\n")
    .replace(/\n[\t ]+/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim());
}

function mimeParts(payload, out=[]) {
  if (!payload || typeof payload !== "object") return out;
  if (typeof payload.mimeType === "string" && payload.body?.data) out.push({ mimeType:payload.mimeType.toLowerCase(), data:payload.body.data });
  for (const part of Array.isArray(payload.parts) ? payload.parts : []) mimeParts(part,out);
  return out;
}

export function safeMessageText(payload) {
  const parts = mimeParts(payload);
  const plain = parts.find(p=>p.mimeType === "text/plain");
  if (plain) return decodeBase64Url(plain.data).slice(0,40_000);
  const html = parts.find(p=>p.mimeType === "text/html");
  return html ? htmlToSafeText(decodeBase64Url(html.data)).slice(0,40_000) : "";
}

export function lamLessonCandidate(message) {
  const subject = header(message, "subject");
  if (!/^\s*(?:(?:fw|fwd|전달)\s*:\s*)?\[용주\s+Lam\s+(?:데일리\s+)?스터디(?:\s+(?:보강|수정|정정))?\]/i.test(subject)) return null;
  const title = parseLessonTitle(subject);
  if (!title.day) return null;
  const body = safeMessageText(message.payload);
  if (!body) return null;
  const internalDate = Number(message.internalDate ?? message.internal_date);
  if (!Number.isFinite(internalDate) || internalDate <= 0) return null;
  return {
    messageId: String(message.id ?? ""), threadId: String(message.threadId ?? message.thread_id ?? ""),
    title: subject.slice(0,200), body, receivedAt: Math.trunc(internalDate),
    receivedOn: new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Seoul"}).format(new Date(internalDate)),
    lessonDate: title.lessonDate, dayNumber: title.day,
    deliveryKind: /^\s*(?:fw|fwd|전달)\s*:/i.test(subject) ? "forward" : null,
    relationKind: /수정|정정/.test(subject) ? "update" : title.relation,
    sourceRef: `https://mail.google.com/mail/u/0/#all/${encodeURIComponent(String(message.id ?? ""))}`,
  };
}

export function header(message, name) {
  const h = message?.payload?.headers ?? message?.headers ?? [];
  return String(h.find(v=>String(v.name).toLowerCase()===name.toLowerCase())?.value ?? "");
}

export function safeGmailApiError(status, error) {
  if (error === "invalid_grant" || status === 401) return "gmail_auth_expired";
  if (status === 403) return "gmail_permission_error";
  if (status === 404) return "gmail_source_missing";
  if (status === 429) return "gmail_rate_limited";
  if (status >= 500) return `gmail_http_${status}`;
  return "gmail_request_rejected";
}

/** Recognize only the two observed integrated digest families; lesson content still requires a bounded LAM section. */
export function isLamDigestSubject(value) {
  const subject=String(value??"").normalize("NFKC").replace(/[\u200b\uFEFF]/g,"").trim();
  return /(?:\[\s*용주\s+아침\s+다이어리\s*\]|\bDaily(?=\s*브리핑))/iu.test(subject);
}

export function explicitGmailDate(value) {
  const match=String(value??"").match(/(?:^|\D)(\d{4})(?:-|\.\s*|년\s*)(\d{1,2})(?:-|\.\s*|월\s*)(\d{1,2})(?:일)?(?:$|\D)/);
  if(!match)return null;
  const iso=`${match[1]}-${match[2].padStart(2,'0')}-${match[3].padStart(2,'0')}`;
  return /^\d{4}-\d{2}-\d{2}$/.test(iso)&&Number.isFinite(Date.parse(iso+'T00:00:00Z'))&&new Date(iso+'T00:00:00Z').toISOString().slice(0,10)===iso?iso:null;
}

/** Extract only explicitly bounded LAM blocks from the integrated diary. */
export function diaryLessonCandidates(message) {
  const subject=header(message,'subject');
  if(!isLamDigestSubject(subject))return [];
  const parts=mimeParts(message.payload),plain=parts.find(p=>p.mimeType==='text/plain'),html=parts.find(p=>p.mimeType==='text/html');
  const text=html?htmlToSafeText(decodeBase64Url(html.data).replace(/<h([1-6])\b[^>]*>/gi,(_,n)=>'\n'+'#'.repeat(Number(n))+' ')):plain?decodeBase64Url(plain.data):'';
  const receivedAt=Number(message.internalDate??message.internal_date);if(!Number.isSafeInteger(receivedAt)||receivedAt<1)return [];
  const opening=text.split('\n').slice(0,4).join(' '),hasOpeningDate=/\d{4}(?:-|\.|년)/.test(opening),diaryDate=explicitGmailDate(opening)??(hasOpeningDate?null:explicitGmailDate(subject));
  const lines=text.split('\n'),result=[];
  const heading=line=>/^(#{1,6})\s+(.+)$/.exec(line.trim());
  const normalizeHeading=line=>line.normalize('NFKC').replace(/[\u200b\uFEFF]/g,'').trim();
  const lamHeading=line=>/^(?:#{1,6}\s+)?(?:[A-Z]\s*[·•.:)\-]\s*)?(?:오늘의\s+)?Lam(?=\s|FPE|스터디|Day|[—–:|\-])\s*(?:FPE\s*)?(?:스터디\s*)?[—–:|\-]?\s*Day\s*(\d{1,3})\b(.*)$/i.exec(normalizeHeading(line));
  const unrelated=line=>/^(?:#{1,6}\s+)?(?:[A-Z]\s*[·•.:)\-]\s*)?(?:오늘의\s+)?(?:방향|일정|시장|밤사이|포장재|창업지원|챙길\s*메일|Lam\s+(?:HR|안내)|피드백\s*하나)/i.test(normalizeHeading(line));
  const curriculum=/^(?:\d{1,2}[.、)]|목표|핵심|필수|퀴즈|정답|해설|출처|참고|자료|피드백|선택|오늘의 완료)/;
  for(let i=0;i<lines.length;i++){
    const m=lamHeading(lines[i]);if(!m||html&&!heading(lines[i]))continue;
    const level=heading(lines[i])?.[1].length??1,start=i,block=[];
    for(i++;i<lines.length;i++){
      const h=heading(lines[i]);
      if((lamHeading(lines[i])&&(!html||h))||h&&(h[1].length<=level||h[1].length<=2&&!curriculum.test(h[2]))){i--;break;}
      // A known unrelated diary segment can be a plain line in older exports.
      if(unrelated(lines[i])||/^(?:\d{4}-\d{2}-\d{2}.*7일 회고|금요일 기술 리서치|시장·프로젝트)/.test(lines[i].trim())){i--;break;}
      block.push(lines[i]);
    }
    const body=block.join('\n').replace(/\n첨부:[\s\S]*$/,'').trim();if(!body)continue;
    const dayNumber=Number(m[1]);if(dayNumber<1)continue;
    const sectionDate=explicitGmailDate(lines[start])??diaryDate;
    const lessonDate=parseLessonTitle(`${sectionDate??''} | Day ${dayNumber}`).lessonDate;
    const topic=/^(?:주제\s*[:：]\s*)(.+)$/m.exec(body)?.[1]?.trim()??(m[2].replace(/^[\s—–:|-]+/,'').trim()||null);
    const stableTopic=(topic??m[2]).normalize('NFKC').toLocaleLowerCase('en').replace(/[^\p{L}\p{N}]+/gu,'-').replace(/^-|-$/g,'').slice(0,64)||'lesson';
    result.push({messageId:String(message.id??''),threadId:String(message.threadId??message.thread_id??''),receivedAt,receivedOn:new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul'}).format(new Date(receivedAt)),lessonDate,dayNumber,topic,body,sectionKey:`day-${dayNumber}-${lessonDate??'undated'}-${stableTopic}`,completeness:body.length<500?'partial_reference':'inline_section',sourceHeading:lines[start].replace(/^#+\s*/,''),title:`${lessonDate??'날짜 확인 필요'} | Day ${dayNumber}${topic?' | '+topic:''}`,sourceRef:`https://mail.google.com/mail/u/0/#all/${encodeURIComponent(String(message.id??''))}`});
  }
  return result.filter(item=>item.completeness!=='partial_reference'||!result.some(other=>other!==item&&other.dayNumber===item.dayNumber&&other.lessonDate===item.lessonDate&&other.completeness==='inline_section'));
}
