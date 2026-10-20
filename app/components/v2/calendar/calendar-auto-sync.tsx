"use client";
import {useEffect} from 'react';
import {createCalendarHttpSource} from '@/lib/integrations/calendar.mjs';
import {createCalendarAutoSync} from '@/lib/integrations/calendar-auto-sync.mjs';
const sync = createCalendarAutoSync({source:createCalendarHttpSource(),refreshed:()=>window.dispatchEvent(new Event('yongju-calendar-refresh'))});
export default function CalendarAutoSync() {
  useEffect(()=>sync.start(document),[]);
  return null;
}
