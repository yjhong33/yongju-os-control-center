import { header, htmlToSafeText } from './content.mjs';
import { parseSender } from './attention-classifier.mjs';
import { cleanMailPreview } from './preview-clean.mjs';
import { sanitizeAttentionHtml } from './attention-html.mjs';
import { gmailOriginalUrl } from './links.mjs';

function collectParts(payload) {
  let html = null, text = null;
  const attachments = [];
  const pending = payload ? [payload] : [];
  while (pending.length) {
    const part = pending.pop();
    const mimeType = String(part.mimeType ?? '').toLowerCase();
    if (part.filename || part.body?.attachmentId) {
      if (part.filename) attachments.push({
        filename: String(part.filename).slice(0, 500),
        mimeType, byteSize: Number.isSafeInteger(part.body?.size) ? part.body.size : 0,
      });
      continue;
    }
    const data = part.body?.data;
    if (typeof data === 'string') {
      if (mimeType === 'text/html' && html === null) html = Buffer.from(data, 'base64url').toString('utf8');
      if (mimeType === 'text/plain' && text === null) text = Buffer.from(data, 'base64url').toString('utf8');
    }
    if (Array.isArray(part.parts)) {
      for (let i = part.parts.length - 1; i >= 0; i--) if (part.parts[i]) pending.push(part.parts[i]);
    }
  }
  return { html, text, attachments };
}

function address(value) {
  const { sender, senderEmail } = parseSender(value);
  return { name: sender === senderEmail ? null : sender, email: senderEmail };
}

export function mailboxContent(message, saved, email) {
  const parts = collectParts(message.payload);
  const html = parts.html === null ? null : sanitizeAttentionHtml(parts.html);
  const plain = cleanMailPreview(parts.text ?? (html ? htmlToSafeText(html.html) : ''));
  const removed = plain.removed;
  const cleaned = html?.cleaned.count ? html.cleaned : {
    count: removed.count, kinds: removed.kinds, removedPreview: removed.preview,
  };
  const from = header(message, 'from');
  const recipients = header(message, 'to').match(/(?:[^,"\\]|"(?:[^"\\]|\\.)*")+/g) ?? [];
  return {
    ok: true, messageId: saved.messageId, threadId: saved.threadId,
    rfc822MessageId: header(message, 'message-id').trim().slice(0, 998) || null,
    subject: saved.subject, from: from ? address(from) : { name: saved.sender, email: saved.senderEmail },
    to: recipients.map(address).filter(recipient => recipient.email),
    receivedAt: saved.receivedAt, category: saved.category, labels: saved.labels,
    html: html?.html ?? null, text: plain.text, cleaned,
    images: html?.images ?? { remote: 0, trackingRemoved: 0 }, links: html?.links ?? 0,
    attachments: parts.attachments, originalUrl: gmailOriginalUrl(saved.messageId, email),
    bodyMayBeTruncated: html?.bodyMayBeTruncated ?? false,
  };
}
