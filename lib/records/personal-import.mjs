import {missingSchema} from '../notion/schema-availability.mjs';
// Restore from "내 기록 내보내기" (2026-11-24). Merge only: a record that is already there is kept as it is, nothing
// is deleted or overwritten, and only records the person wrote are read back (no credentials, caches or server state).
// Every row is written under the signed-in account; the file cannot choose an owner.
import { accountMarker } from './personal-export.mjs';
import { ONBOARDING_DDL, DETAILS_DDL, AVATARS_DDL } from '../profile/profile-api.mjs';
import { ITEM_ICONS_DDL } from '../personal-os/item-icons-api.mjs';

const MAX_BYTES = 8 * 1024 * 1024;
const MAX_ROWS = 10_000;
const CHUNK = 50;
const headers = { 'Cache-Control': 'private, no-store' };
const json = (value, status = 200) => Response.json(value, { status, headers });

// Parents before children, so references resolve. Keys are the export's record names.
export const IMPORT_TABLES = Object.freeze([
  ['domains', 'life_domains'], ['goals', 'life_goals'], ['projects', 'life_projects'], ['project_steps', 'project_steps'],
  ['project_milestones', 'project_milestones'], ['project_calendar_colors', 'project_calendar_colors'], ['project_weekly_reviews', 'project_weekly_reviews'],
  ['journal_entries', 'life_journal_entries'], ['weekly_concepts', 'weekly_concepts'], ['weekly_project_links', 'weekly_concept_projects'],
  ['library_items', 'library_items'], ['lam_entries', 'lam_journal_entries'], ['lam_insight_links', 'lam_insight_links'],
  ['thirty_days_items', 'personal_os_day_items'], ['thirty_days_item_schedules', 'personal_os_day_item_schedules'],
  ['thirty_days_item_revisions', 'personal_os_day_item_revisions'], ['thirty_days_checks', 'personal_os_day_checks'],
  ['thirty_days_reflections', 'personal_os_day_reflections'], ['thirty_days_weekly_keeps', 'personal_os_day_weekly_keeps'],
  ['experiment_habits', 'personal_os_habits'], ['experiment_habit_logs', 'personal_os_habit_logs'], ['experiment_tasks', 'personal_os_tasks'],
  ['experiment_recurrences', 'personal_os_recurrences'], ['experiment_occurrences', 'personal_os_occurrences'],
  ['experiment_reflections', 'personal_os_reflections'], ['experiment_weekly_reflections', 'personal_os_weekly_reflections'],
  ['experiment_decisions', 'personal_os_decisions'],
  ['profile', 'onboarding_profiles'], ['profile_details', 'profile_details'], ['item_icons', 'personal_os_item_icons'], ['profile_avatar', 'profile_avatars'],
]);
const LAZY_DDL = { onboarding_profiles: ONBOARDING_DDL, profile_details: DETAILS_DDL, personal_os_item_icons: ITEM_ICONS_DDL, profile_avatars: AVATARS_DDL };

export class ImportError extends Error { constructor(code, status = 400) { super(code); this.code = code; this.status = status; } }
const plain = value => value === null || ['string', 'number', 'boolean'].includes(typeof value);

/** Check an export file before anything is written. Returns the rows per table key. */
export async function readArchive(archive, userId) {
  if (!archive || typeof archive !== 'object' || Array.isArray(archive)) throw new ImportError('invalid_file');
  if (typeof archive.format !== 'string' || !/^yongju-os-personal-records\/v[12]$/.test(archive.format)) throw new ImportError('invalid_file');
  if (!archive.records || typeof archive.records !== 'object' || Array.isArray(archive.records)) throw new ImportError('invalid_file');
  // v2 files carry the account they came from; a backup goes back into that account only.
  if (archive.format.endsWith('/v2') && archive.account !== await accountMarker(userId)) throw new ImportError('different_account', 409);
  let total = 0;
  const picked = [];
  for (const [key, table] of IMPORT_TABLES) {
    const rows = archive.records[key];
    if (rows === undefined) continue;
    if (!Array.isArray(rows)) throw new ImportError('invalid_file');
    total += rows.length;
    if (total > MAX_ROWS) throw new ImportError('too_many_records', 413);
    picked.push({ key, table, rows: rows.filter(row => row && typeof row === 'object' && !Array.isArray(row) && Object.values(row).every(plain)) });
  }
  return { picked, total };
}

async function columnsOf(db, table) {
  try {
    const info = (await db.prepare(`PRAGMA table_info("${table}")`).all())?.results ?? [];
    return { names: new Set(info.map(c => c.name)), keys: info.filter(c => c.pk > 0).map(c => c.name) };
  } catch { return null; }
}

/** Write the rows (INSERT OR IGNORE, under userId). Returns counts; never throws for a single bad row. */
export async function importRecords(db, userId, archive) {
  const { picked } = await readArchive(archive, userId);
  const needsV2=picked.some(({table,rows})=>['project_milestones','project_calendar_colors','project_weekly_reviews'].includes(table)&&rows.length || table==='life_projects'&&rows.some(r=>r.why!=null || r.kind==='habit'&&!String(r.id).startsWith('experiment-')));
  if(needsV2)try {await db.prepare('SELECT kind,why FROM life_projects WHERE user_id=? LIMIT 0').bind(userId).all();}
  catch(error){if(missingSchema(error,['kind','why']))throw new ImportError('migration_required',409);throw error;}
  let added = 0, kept = 0, skipped = 0;
  for (const { table, rows } of picked) {
    if (!rows.length) continue;
    if (LAZY_DDL[table]) await db.prepare(LAZY_DDL[table]).run();
    const shape = await columnsOf(db, table);
    if (!shape || !shape.names.has('user_id')) { skipped += rows.length; continue; }
    const statements = [];
    for (const row of rows) {
      const cols = Object.keys(row).filter(c => c !== 'user_id' && shape.names.has(c));
      if (shape.keys.some(k => k !== 'user_id' && row[k] == null)) { skipped++; continue; } // no key: cannot match
      const names = ['user_id', ...cols].map(c => `"${c}"`).join(', ');
      statements.push(db.prepare(`INSERT OR IGNORE INTO "${table}" (${names}) VALUES (${['?', ...cols.map(() => '?')].join(', ')})`)
        .bind(userId, ...cols.map(c => typeof row[c] === 'boolean' ? Number(row[c]) : row[c])));
    }
    for (let i = 0; i < statements.length; i += CHUNK) {
      const part = statements.slice(i, i + CHUNK);
      let results;
      try { results = await db.batch(part); }
      catch {
        // One bad row (e.g. a reference that no longer exists) must not stop the rest: write them one by one.
        results = [];
        for (const statement of part) { try { results.push(await statement.run()); } catch { results.push(null); } }
      }
      for (const result of results) {
        if (!result) skipped++;
        else if ((result.meta?.changes ?? 0) > 0) added++;
        else kept++;
      }
    }
  }
  return { added, kept, skipped };
}

export function createPersonalImportHandler({ getUser, getDb }) {
  return async request => {
    const user = await getUser();
    if (!user?.userId) return json({ ok: false, code: 'unauthenticated' }, 401);
    if (request.method !== 'POST') return json({ ok: false, code: 'method_not_allowed' }, 405);
    const db = await getDb();
    if (!db) return json({ ok: false, code: 'storage_unavailable' }, 503);
    const length = Number(request.headers.get('content-length') ?? 0);
    if (length > MAX_BYTES) return json({ ok: false, code: 'file_too_large' }, 413);
    let archive;
    try {
      const text = await request.text();
      if (text.length > MAX_BYTES) return json({ ok: false, code: 'file_too_large' }, 413);
      archive = JSON.parse(text);
    } catch { return json({ ok: false, code: 'invalid_file' }, 400); }
    try {
      return json({ ok: true, ...(await importRecords(db, user.userId, archive)) });
    } catch (error) {
      if (error instanceof ImportError) return json({ ok: false, code: error.code }, error.status);
      return json({ ok: false, code: 'storage_unavailable' }, 503);
    }
  };
}
