import { createLibraryStore } from './library-store.mjs';
import { gmailAccountLink } from '../gmail/links.mjs';

export const libraryJson = (value, status = 200) => Response.json(value, {
  status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' },
});
export function libraryStorageFailure(error) {
  const code = /no such column: (?:\w+\.)?confirmed_at/i.test(String(error?.message ?? error)) ? 'schema_required' : 'storage_unavailable';
  return libraryJson({ ok: false, code, error: 'Could not load or save the confirmation state.' }, 503);
}
export function withOriginalLink(item, email) {
  return { ...item, originalUrl: gmailAccountLink(item.sourceRef, email) };
}

export async function readAttention(db, user, request, now = Date.now()) {
  const params = new URL(request.url).searchParams;
  if ([...params.keys()].some(k => !['view', 'limit', 'offset'].includes(k))) return libraryJson({ ok: false, code: 'invalid_contract' }, 400);
  const integer = (name, fallback, min, max) => {
    const raw = params.get(name);
    if (raw === null) return fallback;
    if (!/^\d+$/.test(raw)) return null;
    const value = Number(raw);
    return Number.isSafeInteger(value) && value >= min && value <= max ? value : null;
  };
  const limit = integer('limit', 100, 1, 200), offset = integer('offset', 0, 0, Number.MAX_SAFE_INTEGER);
  if (limit === null || offset === null) return libraryJson({ ok: false, code: 'invalid_contract' }, 400);
  const result = await createLibraryStore(db).attention(user.userId, { now, limit, offset });
  return libraryJson({ ok: true, ...result, items: result.items.map(item => withOriginalLink(item, user.email)) });
}

/** Server-only explicit acknowledgement. No Gmail transport or business approval is involved. */
export function createLibraryConfirmationApi({ getUser, getDb, now = Date.now }) {
  return async (request, { params } = {}) => {
    try {
      const user = await getUser();
      if (!user?.userId) return libraryJson({ ok: false, code: 'unauthenticated' }, 401);
      if (request.method !== 'POST') return libraryJson({ ok: false, code: 'method_not_allowed' }, 405);
      const origin = request.headers.get('origin');
      if ((origin && origin !== new URL(request.url).origin) || request.headers.get('sec-fetch-site') === 'cross-site') return libraryJson({ ok: false, code: 'origin_rejected' }, 403);
      const { id } = await params;
      if (typeof id !== 'string' || !/^[A-Za-z0-9_-]{1,100}$/.test(id)) return libraryJson({ ok: false, code: 'invalid_contract' }, 400);
      if (!request.headers.get('content-type')?.toLowerCase().startsWith('application/json')) return libraryJson({ ok: false, code: 'invalid_contract' }, 400);
      const reader = request.body?.getReader();
      if (!reader) return libraryJson({ ok: false, code: 'invalid_contract' }, 400);
      let size = 0, text = '';
      const decoder = new TextDecoder();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.length;
        if (size > 1024) { await reader.cancel(); return libraryJson({ ok: false, code: 'payload_too_large' }, 413); }
        text += decoder.decode(value, { stream: true });
      }
      text += decoder.decode();
      let body;
      try { body = JSON.parse(text); } catch { return libraryJson({ ok: false, code: 'invalid_contract' }, 400); }
      if (!body || typeof body !== 'object' || Array.isArray(body) || Object.keys(body).length) return libraryJson({ ok: false, code: 'invalid_contract' }, 400);
      const binding = await getDb();
      if (!binding) return libraryJson({ ok: false, code: 'storage_unavailable' }, 503);
      const db = binding.withSession?.('first-primary') ?? binding;
      const item = await createLibraryStore(db).confirm({ userId: user.userId, id, now: new Date(now()).toISOString() });
      if (!item) return libraryJson({ ok: false, code: 'not_found' }, 404);
      return libraryJson({ ok: true, item });
    } catch (error) { return libraryStorageFailure(error); }
  };
}
