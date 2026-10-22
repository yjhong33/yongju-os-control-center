"use client";
import {useEffect} from 'react';
import {createCalendarHttpSource} from '@/lib/integrations/calendar.mjs';
import {createCalendarAutoSync} from '@/lib/integrations/calendar-auto-sync.mjs';

/** UX-18: the background sync announces its phase so Today can show "syncing" / "failed" without its own request. */
export type CalendarSyncPhase = 'syncing'|'done'|'failed';
export const calendarSyncState: {phase: CalendarSyncPhase|null} = {phase:null};
const announce = (phase: CalendarSyncPhase) => { calendarSyncState.phase = phase; window.dispatchEvent(new CustomEvent('yongju-calendar-sync',{detail:phase})); };
const http = createCalendarHttpSource();
const source = {...http, sync: async (from: string, to: string) => {
  announce('syncing');
  try { const result = await http.sync(from,to); announce('done'); return result; } catch (error) { announce('failed'); throw error; }
}};
const sync = createCalendarAutoSync({source,refreshed:()=>window.dispatchEvent(new Event('yongju-calendar-refresh'))});
export default function CalendarAutoSync() {
  useEffect(()=>sync.start(document),[]);
  return null;
}
