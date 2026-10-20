import {addDays} from './calendar.mjs';
export const CALENDAR_SYNC_INTERVAL = 5 * 60 * 1000;
// One controller per tab, retained across page navigation. No tokens or event data retained.
export function createCalendarAutoSync({source, refreshed, now=Date.now, clock=globalThis}) {
  let lastAttempt = -Infinity, pending = null;
  async function tick() {
    if (pending || now()-lastAttempt < CALENDAR_SYNC_INTERVAL) return;
    lastAttempt = now();
    pending = (async () => {
      try {
        const status = await source.status();
        if (!status.configured || status.state === 'not_connected' || status.failure === 'calendar_auth_expired') return;
        const today = new Intl.DateTimeFormat('en-CA', {timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(now()));
        await source.sync(addDays(today,-7),addDays(today,60));
        refreshed();
      } catch {
        // Keep the saved snapshot and its actual success timestamp. Retry only next interval.
      } finally { pending = null; }
    })();
    await pending;
  }
  return {
    start(document) {
      let stopped = false, timer;
      const schedule = () => {
        clock.clearTimeout(timer);
        if (stopped || document.visibilityState !== 'visible') return;
        void tick();
        timer = clock.setTimeout(schedule, pending ? CALENDAR_SYNC_INTERVAL : Math.max(1, CALENDAR_SYNC_INTERVAL-(now()-lastAttempt)));
      };
      document.addEventListener('visibilitychange',schedule);
      schedule();
      return () => {stopped=true;clock.clearTimeout(timer);document.removeEventListener('visibilitychange',schedule);};
    },
  };
}
