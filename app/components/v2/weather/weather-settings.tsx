"use client";

import { useEffect, useState } from "react";
import { StatusBadge, type BadgeTone } from "../ui";
import { describeWeather } from "@/lib/integrations/weather.mjs";

type Loc = { label: string; latitude: number; longitude: number; version?: number };

/** 설정 › 날씨: 지역 선택(PUT /api/weather/location, CAS) + 현재 상태(GET /api/weather). No automatic location access. */
export default function WeatherSettings() {
  const [locations, setLocations] = useState<Loc[] | null>(null);
  const [current, setCurrent] = useState<Loc | null>(null);
  const [choice, setChoice] = useState("");
  const [weather, setWeather] = useState<ReturnType<typeof describeWeather> | null>(null);
  const [status, setStatus] = useState<{ text: string; error?: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let alive = true;
    type J = { ok?: boolean; items?: Loc[]; location?: Loc | null; state?: string };
    const get = (u: string) => fetch(u, { cache: "no-store" }).then(r => r.json() as Promise<J>);
    Promise.all([get("/api/weather/locations"), get("/api/weather/location"), get("/api/weather")])
      .then(([l, loc, w]) => { if (!alive) return; setLocations(l?.items ?? []); setCurrent(loc?.location ?? null); setChoice(loc?.location?.label ?? ""); setWeather(describeWeather(w)); },
        () => { if (alive) { setLocations([]); setStatus({ text: "Couldn’t load weather settings.", error: true }); } });
    return () => { alive = false; };
  }, [attempt]);

  const save = () => {
    const picked = locations?.find(l => l.label === choice);
    if (!picked) return;
    setBusy(true); setStatus(null);
    fetch("/api/weather/location", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ label: picked.label, latitude: picked.latitude, longitude: picked.longitude, expectedVersion: current?.version ?? 0 }) })
      .then(async r => { const b = (await r.json().catch(() => null)) as { ok?: boolean; code?: string } | null; if (!r.ok || !b?.ok) throw new Error(b?.code ?? "request_failed"); })
      .then(() => { setStatus({ text: "Location saved. The server fetches weather from Open-Meteo." }); setAttempt(n => n + 1); })
      .catch((e: Error) => { setStatus({ text: e.message === "version_conflict" ? "It changed elsewhere first; reloaded." : "Couldn’t save the location.", error: true }); setAttempt(n => n + 1); })
      .finally(() => setBusy(false));
  };

  const tone: BadgeTone = !current ? "neutral" : weather?.tone === "danger" ? "danger" : weather?.tone === "unverified" ? "unverified" : "done";
  return (
    <section className="v2-panel" aria-labelledby="weather-h">
      <div className="v2-settings-card-head"><h2 id="weather-h" className="v2-h2">Weather</h2><StatusBadge tone={tone}>{!current ? "Off" : weather?.tone === "danger" ? "Fetch failed" : weather?.tone === "unverified" ? "Out of date" : "On"}</StatusBadge></div>
      {weather && current && <p className="v2-meta" style={{ margin: 0 }}><strong>{weather.text}</strong> · {weather.detail}</p>}
      <div className="v2-form-actions">
        <label className="v2-label" style={{ flex: "1 1 200px" }}>Location
          <select className="v2-control" value={choice} onChange={e => setChoice(e.target.value)} disabled={busy || !locations?.length}>
            <option value="">{locations === null ? "Loading…" : "Choose a location"}</option>
            {(locations ?? []).map(l => <option key={l.label} value={l.label}>{l.label}</option>)}
          </select>
        </label>
        <button type="button" className="v2-btn" onClick={save} disabled={busy || !choice || choice === current?.label}>{busy ? "Saving…" : "Save location"}</button>
      </div>
      <span aria-live="polite" className="v2-meta" style={{ color: status?.error ? "var(--v2-danger)" : undefined }}>{status?.text}</span>
      <p className="v2-meta" style={{ margin: 0 }}>Uses only the location you choose — no location permission. Source: Open-Meteo (CC BY 4.0), a forecast-model estimate the server stores every 15 minutes.</p>
    </section>
  );
}
