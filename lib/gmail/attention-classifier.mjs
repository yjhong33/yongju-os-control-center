import { cleanMailPreview } from './preview-clean.mjs';
import { header, isLamDigestSubject } from './content.mjs';

const ACTION = /\b(action required|please (?:reply|respond|confirm|approve|review|submit|sign)|reply (?:by|before)|respond (?:by|before)|approval needed|due by|deadline)\b|회신(?:해|부탁|요청)|답변(?:해|부탁|요청)|승인(?:해|요청|필요)|제출(?:해|요청|필요)|서명(?:해|요청|필요)|기한|마감/iu;
const RESEARCH = /mckinsey|insights?|industry|semiconductor|manufactur(?:ing|e)|technology|research|market report|strategy|whitepaper|white paper|산업|반도체|제조|기술|리서치|시장 분석|인사이트|보고서/iu;
const AUTO = /no[- ]?reply|do not reply|noreply|notification|automated message|자동 알림|시스템 알림/iu;
const safe = (value, max) => String(value ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);

export function parseSender(value) {
  const raw = safe(value, 500);
  const match = /^(.*?)\s*<([^<>\s]+@[^<>\s]+)>\s*$/.exec(raw);
  const email = safe(match?.[2] ?? (raw.includes('@') ? raw : ''), 254).toLowerCase();
  const sender = safe(match?.[1]?.replace(/^"|"$/g, '') ?? raw, 200) || email || 'Unknown sender';
  return { sender, senderEmail: email };
}

/** Rule-based triage over Gmail metadata/snippet only. Never claims an LLM classified a message. */
export function classifyAttentionMessage(message) {
  const subject = safe(header(message, 'subject'), 200) || '(No subject)';
  const rawSnippet = String(message?.snippet ?? '').replace(/\r\n?/g, '\n')
    .split('\n').map(line => safe(line, 240)).join('\n').trim().slice(0, 240);
  const cleaned = cleanMailPreview(rawSnippet);
  const snippet = safe(cleaned.text, 240);
  const previewCleaned = cleaned.removed.count > 0;
  const labels = [...new Set((Array.isArray(message?.labelIds) ? message.labelIds : []).filter(x => typeof x === 'string' && /^(?:[A-Z_]+|Label_\d{1,24})$/.test(x)).slice(0, 40))].sort();
  const { sender, senderEmail } = parseSender(header(message, 'from'));
  const listMail = Boolean(header(message, 'list-id') || header(message, 'list-unsubscribe') || /CATEGORY_FORUMS/.test(labels.join(' ')));
  const text = `${subject}\n${snippet}`;
  const important = labels.includes('IMPORTANT') || labels.includes('STARRED');
  const unread = labels.includes('UNREAD');
  const daily = isLamDigestSubject(subject);
  const newsletter = listMail || /newsletter|digest|weekly update/iu.test(subject);
  let category = 'low_priority', priorityScore = 15, confidence = 82, reason = 'No action or high-value signal found in available mail metadata.';

  if (labels.includes('CATEGORY_PROMOTIONS')) {
    category = 'promotions'; priorityScore = 25; confidence = 95; reason = 'Gmail labeled this message Promotions.';
  } else if (daily) {
    category = 'daily_briefing'; priorityScore = 72; confidence = 98; reason = 'Matches the existing Curlio Daily briefing subject rule.';
  } else if (ACTION.test(text) && (!newsletter || !RESEARCH.test(`${text}\n${senderEmail}`))) {
    category = 'action_required'; priorityScore = 90; confidence = 84; reason = 'Subject or short Gmail preview contains an explicit response, approval, submission, deadline, or reply request.';
  } else if (RESEARCH.test(`${text}\n${senderEmail}`)) {
    category = 'research_insights'; priorityScore = important ? 86 : 68; confidence = /mckinsey/iu.test(`${text} ${senderEmail}`) ? 96 : 78;
    reason = /mckinsey/iu.test(`${text} ${senderEmail}`) ? 'McKinsey source or subject is treated as research; it is not classified as a reply request.' : 'Subject, preview, or sender metadata matches an industry/research signal.';
  } else if (important) {
    category = 'important_information'; priorityScore = 78; confidence = 90; reason = 'Gmail marked this message Important or Starred.';
  } else if (newsletter) {
    category = 'promotions'; priorityScore = 25; confidence = 68; reason = 'Newsletter has no stronger action, importance, or research signal.';
  } else if (AUTO.test(`${senderEmail}\n${subject}`)) {
    category = 'low_priority'; priorityScore = 10; confidence = 92; reason = 'Sender or subject is clearly an automated notification.';
  } else if (unread && !newsletter) {
    category = 'general'; priorityScore = 52; confidence = 65; reason = 'Unread received message retained for review; no stronger category signal found.';

  }

  const isAttention = ['promotions', 'action_required', 'important_information', 'research_insights', 'daily_briefing'].includes(category) || category === 'general' && unread;
  return { sender, senderEmail, subject, snippet, rawSnippet, previewCleaned, labels, category, priorityScore, confidence, reason, isAttention };
}

export function isEligibleInboxMessage(message) {
  const labels = new Set(Array.isArray(message?.labelIds) ? message.labelIds : []);
  return !labels.has('SPAM') && !labels.has('TRASH') && !labels.has('SENT') && !labels.has('DRAFT');
}
