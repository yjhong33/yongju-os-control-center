import { decodeEntities } from './content.mjs';
import { cleanMailPreview } from './preview-clean.mjs';

export const BODY_LIMIT = 512 * 1024;
const tags = new Set('a abbr b blockquote br caption center code col colgroup dd div dl dt em font h1 h2 h3 h4 h5 h6 hr i img li ol p pre s small span strong sub sup table tbody td tfoot th thead tr u ul'.split(' '));
const blocks = new Set('script iframe object form svg math template noscript textarea title head button audio video'.split(' '));
const attributes = new Set('alt align bgcolor border cellpadding cellspacing class colspan color dir face height id lang rowspan size title valign width'.split(' '));
const escape = value => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const encoder = new TextEncoder();

function declarations(css) {
  return css.split(';').map(value => value.trim()).filter(value => {
    // Restrict properties and function syntax to passive layout and typography.
    return /^(?:(?:min-|max-)?(?:width|height)|margin[\w-]*|padding[\w-]*|border[\w-]*|font[\w-]*|background(?:-color)?|color|display|line-height|text[\w-]*|vertical-align|white-space|table-layout|opacity|visibility)\s*:\s*[\w\s#.%,'"+!\/-]+$/i.test(value);
  }).join(';');
}

function stylesheet(css) {
  const source = css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/@import[^;{}]*(?:;|$)/gi, '');
  return Array.from(source.matchAll(/([^{}]+)\{([^{}]*)\}/g), ([, selector, body]) => {
    const name = selector.trim();
    const safe = declarations(body);
    return /^[\w.#\s,>+~-]+$/.test(name) && safe ? `${name}{${safe}}` : '';
  }).join('');
}

function safeUrl(value, image) {
  if (image && /^data:image\/(?:png|jpeg|gif|webp);base64,[a-z0-9+/=]+$/i.test(value)) return value;
  try {
    const url = new URL(value.startsWith('//') ? 'https:' + value : value);
    if (['https:', 'http:'].includes(url.protocol) && url.hostname && !url.username && !url.password) return url.href;
    if (!image && url.protocol === 'mailto:') return url.href;
  } catch { /* Relative and malformed URLs are omitted. */ }
  return '';
}

export function sanitizeAttentionHtml(input) {
  const images = { remote: 0, trackingRemoved: 0 };
  const cleaned = { count: 0, kinds: [], removedPreview: '' };
  let links = 0, bytes = 0, bodyMayBeTruncated = false, leading = true;
  const output = [];
  // Recognize complete tags with quoted attributes. Emit only freshly serialized allowlisted markup.
  const tokens = /<!--[\s\S]*?(?:-->|$)|<![^>]*>|<\/?[a-z][\w:-]*(?:\s+(?:"[^"]*"|'[^']*'|[^"'<>])*)?\s*\/?>|[^<]+|</gi;
  function append(value, splittable = false) {
    const size = encoder.encode(value).length;
    if (size <= BODY_LIMIT - bytes) {
      output.push(value);
      bytes += size;
      return true;
    }
    if (splittable) {
      const prefix = new TextDecoder('utf-8', { fatal: false }).decode(encoder.encode(value).subarray(0, BODY_LIMIT - bytes)).replace(/\ufffd$/, '');
      output.push(prefix);
    }
    bodyMayBeTruncated = true;
    return false;
  }
  let skipUntil = 0;
  for (const match of input.matchAll(tokens)) {
    if (match.index < skipUntil) continue;
    const token = match[0];
    if (token.startsWith('<!')) {
      if (leading && /^<!--\[if\s+[^\]]*mso/i.test(token)) {
        cleaned.count++;
        if (!cleaned.kinds.includes('css_text')) cleaned.kinds.push('css_text');
        cleaned.removedPreview = (cleaned.removedPreview + token).slice(0, 500);
      }
      continue;
    }
    const tag = /^<(\/?)([a-z][\w:-]*)/i.exec(token);
    if (!tag) {
      let value = decodeEntities(token);
      if (leading) {
        const result = cleanMailPreview(value, { preserveEmpty: false });
        value = result.removed.count ? result.text : value;
        cleaned.count += result.removed.count;
        cleaned.kinds = [...new Set([...cleaned.kinds, ...result.removed.kinds])];
        cleaned.removedPreview = (cleaned.removedPreview + result.removed.preview).slice(0, 500);
        leading = !value.trim();
      }
      if (!append(escape(value), true)) break;
      continue;
    }
    const [, closing, rawName] = tag;
    const name = rawName.toLowerCase();
    if (!closing && (name === 'style' || blocks.has(name))) {
      const end = new RegExp(`</${name}\\s*>`, 'ig');
      end.lastIndex = match.index + token.length;
      const close = end.exec(input);
      if (name === 'style' && close) {
        const safe = stylesheet(input.slice(match.index + token.length, close.index));
        if (safe && !append(`<style>${safe}</style>`)) break;
      }
      // matchAll owns its cursor; consume the rest with the explicit skip boundary.
      skipUntil = close ? end.lastIndex : input.length;
      continue;
    }
    if (!tags.has(name)) continue;
    if (closing) {
      if (!['br', 'col', 'hr', 'img'].includes(name) && !append(`</${name}>`)) break;
      continue;
    }
    const raw = token.slice(tag[0].length, -1);
    const values = new Map();
    for (const [, key, double, single, bare] of raw.matchAll(/\s+([\w:-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g)) {
      if (!values.has(key.toLowerCase())) values.set(key.toLowerCase(), decodeEntities(double ?? single ?? bare ?? '').trim());
    }
    const style = declarations(values.get('style') ?? '');
    let suffix = style ? ` style="${escape(style)}"` : '';
    for (const [key, value] of values) {
      if (attributes.has(key)) suffix += ` ${key}="${escape(value)}"`;
    }
    if (name === 'img') {
      const tiny = value => /^(?:0|1)(?:px)?$/i.test(value ?? '');
      if ((tiny(values.get('width') ?? /(?:^|;)width\s*:\s*([^;!]+)/i.exec(style)?.[1]?.trim()) &&
           tiny(values.get('height') ?? /(?:^|;)height\s*:\s*([^;!]+)/i.exec(style)?.[1]?.trim()))
          || /(?:^|;)display\s*:\s*none\b/i.test(style) || values.has('hidden')) {
        images.trackingRemoved++;
        continue;
      }
      const url = safeUrl(values.get('src') ?? '', true);
      if (url.startsWith('data:')) suffix += ` src="${escape(url)}"`;
      else if (url) {
        suffix += ` data-remote-src="${escape(url)}"`;
        images.remote++;
      }
    }
    if (name === 'a') {
      const href = safeUrl(values.get('href') ?? '', false);
      suffix = href ? ` href="${escape(href)}" target="_blank" rel="noopener noreferrer nofollow"` : '';
      if (href) links++;
    }
    if (!append(`<${name}${suffix}>`)) break;
  }
  return { html: output.join(''), cleaned, images, links, bodyMayBeTruncated };
}
