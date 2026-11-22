"use client";

import { useMemo, useSyncExternalStore } from "react";

const COMMON_ZONES = ["Asia/Seoul", "Asia/Tokyo", "Asia/Shanghai", "Asia/Singapore", "America/Los_Angeles", "America/Denver", "America/Chicago", "America/New_York", "Europe/London", "Europe/Berlin", "Australia/Sydney", "UTC"];

function allZones(): string[] {
  try {
    const intl = Intl as unknown as { supportedValuesOf?: (key: string) => string[] };
    return intl.supportedValuesOf?.("timeZone") ?? COMMON_ZONES;
  } catch {
    return COMMON_ZONES;
  }
}

export function zoneLabel(zone: string) {
  try {
    const part = new Intl.DateTimeFormat("en-US", { timeZone: zone, timeZoneName: "shortOffset" }).formatToParts(new Date()).find((item) => item.type === "timeZoneName");
    return part ? `${zone.replace(/_/g, " ")} (${part.value})` : zone;
  } catch {
    return zone;
  }
}

function subscribeNever() {
  return () => {};
}

export default function TimeZoneSelect({ id, name, value, onChange }: { id: string; name: string; value: string; onChange: (value: string) => void }) {
  // The zone list and offset labels differ between the server runtime and the browser,
  // so the server renders only the current value and the browser fills in the full list.
  const hydrated = useSyncExternalStore(subscribeNever, () => true, () => false);
  const zones = useMemo(() => {
    const rest = allZones().filter((zone) => !COMMON_ZONES.includes(zone));
    if (value && !COMMON_ZONES.includes(value) && !rest.includes(value)) rest.unshift(value);
    return rest;
  }, [value]);

  const className = "min-h-12 w-full rounded-xl border border-white/10 bg-[#07101f] px-3 text-base text-slate-100 focus:border-cyan-300/50 focus:outline-none";
  if (!hydrated) {
    return (
      <select id={id} name={name} value={value} onChange={(event) => onChange(event.target.value)} className={className}>
        <option value={value}>{value.replace(/_/g, " ")}</option>
      </select>
    );
  }

  return (
    <select id={id} name={name} value={value} onChange={(event) => onChange(event.target.value)} className={className}>
      <optgroup label="자주 쓰는 시간대">
        {COMMON_ZONES.map((zone) => <option key={zone} value={zone}>{zoneLabel(zone)}</option>)}
      </optgroup>
      <optgroup label="전체">
        {zones.map((zone) => <option key={zone} value={zone}>{zoneLabel(zone)}</option>)}
      </optgroup>
    </select>
  );
}
