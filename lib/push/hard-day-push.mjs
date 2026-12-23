// Morning 고비 알림 (2026-12-08): for each person with a device turned on, one notification on a day when a habit
// still to do today is on its hard day (the same dropoffCurve the app shows). At most one per person per day.
import { createThirtyDaysStore } from '../personal-os/thirty-days.mjs';
import { dropoffCurve } from '../personal-os/deep-insights.mjs';
import { todayKST } from '../personal-os/model.mjs';
import { ensurePushTables, vapidFor } from './push-api.mjs';
import { sendPush } from './web-push.mjs';

export const PUSH_CRON = '30 22 * * *'; // 07:30 KST
const MAX_USERS = 200, MAX_FAILURES = 5;

/** The day's notification for one person, or null. */
export async function hardDayMessage(db, userId, { now = new Date(), lang = 'ko' } = {}) {
  const store = createThirtyDaysStore(db, userId, { now: () => now });
  const today = todayKST(now);
  const { challenges, items } = await store.today();
  const hits = [];
  for (const challenge of challenges) {
    const due = items.filter(item => item.challengeId === challenge.id);
    if (!due.some(item => !item.done)) continue;
    const { record } = await store.insights(challenge.id, { includeRecord: true });
    const curve = dropoffCurve(record, { startDate: challenge.start, endDate: challenge.end, today }, due.map(item => item.id));
    if (!curve.risk) continue;
    for (const alert of curve.alerts) {
      const item = due.find(row => row.id === alert.itemId);
      if (alert.when === 'today' && item && !item.done) hits.push({ challenge, label: item.label, risk: curve.risk });
    }
  }
  if (!hits.length) return null;
  const { challenge, label, risk } = hits[0], more = hits.length - 1;
  const ko = lang !== 'en';
  const who = ko ? (more ? `${label} 외 ${more}개` : label) : (more ? `${label} +${more}` : label);
  return {
    title: ko ? '오늘의 고비' : "Today's hard day",
    body: ko ? `${who} ${risk.day}일째예요. 지난 기록에서 ${risk.tries}번 중 ${risk.breaks}번 끊겼던 날이에요.` : `${who}: day ${risk.day}. ${risk.breaks} of ${risk.tries} runs broke on this day.`,
    url: `/projects/30days?id=${encodeURIComponent(challenge.id)}&tab=log`,
    tag: `hardday:${today}`,
  };
}

export async function runHardDayPush({ db, env = {}, now = new Date(), fetchImpl = fetch }) {
  const today = todayKST(now);
  const result = { users: 0, sent: 0, removed: 0, failed: 0 };
  try { await ensurePushTables(db); } catch { return { ...result, skipped: 'storage' }; }
  const vapid = await vapidFor(db, env, null);
  if (!vapid) return { ...result, skipped: 'no_key' };
  const users = ((await db.prepare('SELECT DISTINCT user_id AS userId FROM push_subscriptions WHERE last_sent_date IS NULL OR last_sent_date <> ? LIMIT ?').bind(today, MAX_USERS).all()).results ?? []).map(row => row.userId);
  for (const userId of users) {
    result.users += 1;
    const subs = (await db.prepare('SELECT endpoint, p256dh, auth, lang, failures FROM push_subscriptions WHERE user_id = ?').bind(userId).all()).results ?? [];
    let message = null;
    try { message = await hardDayMessage(db, userId, { now, lang: subs[0]?.lang }); } catch { result.failed += 1; continue; }
    // Nothing today is also "done for today": the person is not read again until tomorrow.
    await db.prepare('UPDATE push_subscriptions SET last_sent_date = ? WHERE user_id = ?').bind(today, userId).run();
    if (!message) continue;
    for (const sub of subs) {
      const text = sub.lang === subs[0]?.lang ? message : await hardDayMessage(db, userId, { now, lang: sub.lang });
      const sent = await sendPush({ endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } }, text, { ...vapid, fetchImpl });
      if (sent.ok) { result.sent += 1; if (sub.failures) await db.prepare('UPDATE push_subscriptions SET failures = 0 WHERE endpoint = ?').bind(sub.endpoint).run(); }
      else if (sent.gone || sub.failures + 1 >= MAX_FAILURES) { result.removed += 1; await db.prepare('DELETE FROM push_subscriptions WHERE endpoint = ?').bind(sub.endpoint).run(); }
      else { result.failed += 1; await db.prepare('UPDATE push_subscriptions SET failures = failures + 1 WHERE endpoint = ?').bind(sub.endpoint).run(); }
    }
  }
  return result;
}
