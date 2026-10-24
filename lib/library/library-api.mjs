import { libraryJson, libraryStorageFailure, readAttention, withOriginalLink } from './confirmation-api.mjs';
import { createLibraryStore, validateLibraryInput } from './library-store.mjs';

export function createLibraryApi({ getUser, getDb, now = Date.now }) {
  return async request => {
    try {
      const user = await getUser();
      if (!user?.userId) return libraryJson({ ok: false, code: 'unauthenticated', error: 'Sign in to continue.' }, 401);
      const binding = await getDb();
      if (!binding) return libraryJson({ ok: false, code: 'storage_unavailable', error: 'The library is unavailable.' }, 503);
      const db = binding.withSession?.('first-primary') ?? binding;
      const store = createLibraryStore(db);
      if (request.method === 'GET') {
        const params = new URL(request.url).searchParams;
        if (params.has('view')) {
          if (params.get('view') !== 'attention') return libraryJson({ ok: false, code: 'invalid_contract' }, 400);
          return await readAttention(db, user, request, now());
        }
        const items = await store.list(user.userId, { status: params.get('status') ?? undefined,
          kind: params.get('kind') ?? undefined, topic: params.get('topic') ?? undefined, q: params.get('q') ?? undefined });
        return libraryJson({ items: items.map(item => withOriginalLink(item, user.email)) });
      }
      if (request.method !== 'POST') return libraryJson({ error: 'This method is not allowed.' }, 405);
      let body;
      try { body = await request.json(); } catch { return libraryJson({ error: 'Check the input format.' }, 400); }
      const parsed = validateLibraryInput(body);
      if (!parsed.ok) return libraryJson({ error: 'Check the highlighted fields.', fields: parsed.errors }, 422);
      const result = await store.create({ id: crypto.randomUUID(), userId: user.userId, input: parsed.value, now: new Date(now()).toISOString() });
      if ('duplicateId' in result) return libraryJson({ error: 'This material is already saved.', duplicateId: result.duplicateId }, 409);
      return libraryJson({ item: { id: result.item.id } }, 201);
    } catch (error) {
      if (error instanceof Error && error.message === 'INVALID_RELATION') return libraryJson({ error: 'The linked goal or project was not found.' }, 422);
      return libraryStorageFailure(error);
    }
  };
}
