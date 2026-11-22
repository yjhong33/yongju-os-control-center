"use client";
import { useEffect, useRef, useState } from "react";
import { CloudSun, EnvelopeSimple, Trash, ClockCounterClockwise } from "@phosphor-icons/react/ssr";
import { usePrivateRead } from "../private-read";
import { notify } from "../notice";
import { gmailErrorText } from "./gmail-errors";
import { Group, SelectRow, SwitchRow, Tile } from "./settings-list";

/* Rows of the Settings main list and the Mail page that read or save account data through the existing APIs. */

type CalendarStatus = { state: string; configured: boolean; canCreate?: boolean; needsReauthorization?: boolean };
type GmailStatus = { state: string; configured: boolean; scope: string; failure: string | null; syncFailure?: string | null; lastSuccessAt?: number | null };
const RECONNECT = ["gmail_auth_expired", "gmail_scope_insufficient", "gmail_permission_error", "gmail_account_mismatch", "gmail_token_unreadable"];

/** One word for a connection row's value. */
export function useCalendarValue() {
  const read = usePrivateRead<CalendarStatus>("/api/calendar/status");
  const s = read.data;
  if (read.error) return "—";
  if (!s) return "";
  if (!s.configured) return "Unavailable";
  if (s.state === "error" || s.needsReauthorization) return "Reconnect";
  return ["connected", "cached", "configured"].includes(s.state) ? "On" : "Off";
}
export function useGmailValue() {
  const read = usePrivateRead<GmailStatus>("/api/gmail/status");
  const s = read.data;
  if (read.error) return "—";
  if (!s) return "";
  if (!s.configured) return "Unavailable";
  if ([s.failure, s.syncFailure].some(code => RECONNECT.includes(code ?? "")) || s.state === "error") return "Reconnect";
  return ["connected", "cached", "authorized_read_pending"].includes(s.state) ? "On" : "Off";
}

const kst = (ms: number) => new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Seoul", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(ms));

/** Settings › Mail: the Gmail account, whether Delete in Attention moves mail to Gmail's Trash, and the last check. */
export function MailAccount() {
  const read = usePrivateRead<GmailStatus>("/api/gmail/status");
  const s = read.data;
  const form = useRef<HTMLFormElement>(null);
  const [modify, setModify] = useState<boolean | null>(null);
  const reconnect = [s?.failure, s?.syncFailure].find(code => RECONNECT.includes(code ?? ""));
  const linked = Boolean(s && ["configured", "connected", "cached", "authorized_read_pending"].includes(s.state));
  const deleteOn = s?.scope === "gmail.modify";
  // Turning Delete on or off asks Google again for the matching access; the switch shows the request while it leaves.
  useEffect(() => { if (modify !== null) form.current?.requestSubmit(); }, [modify]);
  return <>
    <Group title="Gmail" id="gmail-account-h">
      <li><div className="v2-st-row"><Tile icon={EnvelopeSimple} tone="butter" /><span className="v2-st-label">Account</span>
        <span className="v2-st-value">{read.error ? "—" : !s ? "" : !s.configured ? "Unavailable" : reconnect ? "Reconnect" : s.state === "not_connected" ? "Not connected" : "Connected"}</span>
        {s?.configured && (s.state === "not_connected" || reconnect) && <form action="/api/gmail/connect" method="get" className="v2-st-inline"><button type="submit" className="v2-btn v2-btn-primary v2-st-btn">{reconnect ? "Reconnect" : "Connect"}</button></form>}
      </div></li>
      {s?.configured && linked && <SwitchRow icon={Trash} tone="grey" label="Delete moves to Gmail Trash" checked={modify ?? deleteOn} onChange={setModify} />}
      {s?.lastSuccessAt ? <li><div className="v2-st-row"><Tile icon={ClockCounterClockwise} tone="grey" /><span className="v2-st-label">Last checked</span><span className="v2-st-value v2-num">{kst(s.lastSuccessAt)}</span></div></li> : null}
    </Group>
    {reconnect && <p className="v2-st-note v2-danger-text" role="alert">{gmailErrorText(reconnect)}</p>}
    {read.error && <p className="v2-st-note v2-danger-text" role="alert">Couldn’t load Gmail. <button type="button" className="v2-link-btn" onClick={read.retry}>Try again</button></p>}
    <form ref={form} action="/api/gmail/connect" method="get" hidden>
      {modify && <input type="hidden" name="access" value="modify" />}
      <input type="hidden" name="returnTo" value="/settings" />
    </form>
  </>;
}

type Loc = { label: string; latitude: number; longitude: number; version?: number };
/** Weather location for Home, saved to the account as soon as it is picked (PUT /api/weather/location, CAS). */
export function WeatherRow() {
  const [locations, setLocations] = useState<Loc[] | null>(null);
  const [current, setCurrent] = useState<Loc | null>(null);
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let alive = true;
    type J = { items?: Loc[]; location?: Loc | null };
    const get = (u: string) => fetch(u, { cache: "no-store", credentials: "same-origin" }).then(r => r.json() as Promise<J>);
    Promise.all([get("/api/weather/locations"), get("/api/weather/location")])
      .then(([l, loc]) => { if (alive) { setLocations(l?.items ?? []); setCurrent(loc?.location ?? null); } }, () => { if (alive) setLocations([]); });
    return () => { alive = false; };
  }, [attempt]);
  const save = (label: string) => {
    const picked = locations?.find(l => l.label === label);
    if (!picked) return;
    setBusy(true);
    fetch("/api/weather/location", { method: "PUT", credentials: "same-origin", headers: { "content-type": "application/json" }, body: JSON.stringify({ label: picked.label, latitude: picked.latitude, longitude: picked.longitude, expectedVersion: current?.version ?? 0 }) })
      .then(async r => { const b = await r.json().catch(() => null) as { ok?: boolean } | null; if (!r.ok || !b?.ok) throw new Error(); })
      .catch(() => notify("Couldn’t save the weather location."))
      .finally(() => { setBusy(false); setAttempt(n => n + 1); });
  };
  return <SelectRow icon={CloudSun} tone="sky" label="Weather" value={current?.label ?? ""} placeholder={locations === null ? "" : "Off"} disabled={busy || !locations?.length}
    options={(locations ?? []).map(l => ({ id: l.label, label: l.label }))} onChange={save} />;
}
