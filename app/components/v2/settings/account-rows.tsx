"use client";
import { useEffect, useRef, useState } from "react";
import { CloudSun, EnvelopeSimple, Trash } from "@phosphor-icons/react/ssr";
import { usePrivateRead } from "../private-read";
import { notify } from "../notice";
import { gmailErrorText } from "./gmail-errors";
import { Group, SelectRow, SwitchRow, Tile } from "./settings-list";
import { useT } from "./preferences";
import { saveCurrentLocation, setFollowLocation } from "../weather/current-location";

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


/** Settings › Mail: the Gmail account, whether Delete in Attention moves mail to Gmail's Trash, and the last check. */
export function MailAccount() {
  const t = useT();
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
      <li><div className="v2-st-row"><Tile icon={EnvelopeSimple} tone="butter" /><span className="v2-st-label">{t("Account", "계정")}</span>
        <span className="v2-st-value">{read.error ? "—" : !s ? "" : !s.configured ? t("Unavailable", "사용 불가") : reconnect ? t("Reconnect", "다시 연결") : s.state === "not_connected" ? t("Not connected", "연결 안 됨") : t("Connected", "연결됨")}</span>
        {s?.configured && (s.state === "not_connected" || reconnect) && <form action="/api/gmail/connect" method="get" className="v2-st-inline"><button type="submit" className="v2-btn v2-btn-primary v2-st-btn">{reconnect ? t("Reconnect", "다시 연결") : t("Connect", "연결")}</button></form>}
      </div></li>
      {s?.configured && linked && <SwitchRow icon={Trash} tone="grey" label={t("Delete moves to Gmail Trash", "삭제하면 Gmail 휴지통으로")} checked={modify ?? deleteOn} onChange={setModify} />}
    </Group>
    {reconnect && <p className="v2-st-note v2-danger-text" role="alert">{gmailErrorText(reconnect)}</p>}
    {read.error && <p className="v2-st-note v2-danger-text" role="alert">{t("Couldn’t load Gmail.", "Gmail을 불러오지 못했어요.")} <button type="button" className="v2-link-btn" onClick={read.retry}>{t("Try again", "다시 시도")}</button></p>}
    <form ref={form} action="/api/gmail/connect" method="get" hidden>
      {modify && <input type="hidden" name="access" value="modify" />}
      <input type="hidden" name="returnTo" value="/settings" />
    </form>
  </>;
}

type Loc = { label: string; latitude: number; longitude: number; version?: number };
/** Weather location for Home, saved to the account as soon as it is picked (PUT /api/weather/location, CAS). */
export function WeatherRow() {
  const t = useT();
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
    if (label === "__current_location__") {
      setBusy(true);
      void saveCurrentLocation().then(({ result }) => {
        if (result !== "saved") notify(result === "denied" ? t("Allow location access in your browser settings.", "브라우저 설정에서 위치 접근을 허용해주세요.") : t("Couldn’t get your location. Try again.", "현재 위치를 확인하지 못했어요. 다시 시도해주세요."));
      }).finally(() => { setBusy(false); setAttempt(n => n + 1); });
      return;
    }
    const picked = locations?.find(l => l.label === label);
    if (!picked) return;
    setFollowLocation(false); // a city picked here stays put (Home stops following the phone's position)
    setBusy(true);
    fetch("/api/weather/location", { method: "PUT", credentials: "same-origin", headers: { "content-type": "application/json" }, body: JSON.stringify({ label: picked.label, latitude: picked.latitude, longitude: picked.longitude, expectedVersion: current?.version ?? 0 }) })
      .then(async r => { const b = await r.json().catch(() => null) as { ok?: boolean } | null; if (!r.ok || !b?.ok) throw new Error(); })
      .catch(() => notify(t("Couldn’t save the weather location.", "날씨 위치를 저장하지 못했어요.")))
      .finally(() => { setBusy(false); setAttempt(n => n + 1); });
  };
  return <SelectRow icon={CloudSun} tone="sky" label={t("Weather", "날씨")} value={current?.label ?? ""} placeholder={locations === null ? "" : t("Off", "꺼짐")} disabled={busy || locations === null}
    // A place saved from "use my location" (onboarding, My page) is not in the city list; it still shows as chosen.
    options={[{ id: "__current_location__", label: t("Use current location", "현재 위치 사용") }, ...(current && !(locations ?? []).some(l => l.label === current.label) ? [{ id: current.label, label: current.label }] : []), ...(locations ?? []).map(l => ({ id: l.label, label: l.label }))]} onChange={save} />;
}
