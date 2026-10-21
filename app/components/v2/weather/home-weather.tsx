"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Cloud, CloudDrizzle, CloudFog, CloudLightning, CloudRain, CloudSnow, CloudSun, Sun } from "lucide-react";
import { summarizeWeather } from "@/lib/integrations/weather.mjs";

type Summary = { state: string; text: string; detail: string | null; code: number | null; attribution: { name: string; url: string } | null; tone: string };

function WeatherIcon({ code }: { code: number | null }) {
  if (code === null) return null;
  const props = { size: 16, "aria-hidden": true } as const;
  if (code === 0) return <Sun {...props} />;
  if (code <= 2) return <CloudSun {...props} />;
  if (code === 45 || code === 48) return <CloudFog {...props} />;
  if (code >= 51 && code <= 57) return <CloudDrizzle {...props} />;
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return <CloudRain {...props} />;
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return <CloudSnow {...props} />;
  if (code >= 95) return <CloudLightning {...props} />;
  return <Cloud {...props} />;
}

/**
 * Home header weather from GET /api/weather (server cache, Open-Meteo). One short line — "화성시 18° · 맑음". UX-09: the
 * provider link is no longer on that line; the CC BY 4.0 credit (docs/contracts/weather.md) sits in the details with
 * feels-like, precipitation and base time, one tap away, and in 설정 › 날씨. Never a sample value.
 */
export default function HomeWeather() {
  const [view, setView] = useState<Summary | null>(null);
  useEffect(() => {
    let alive = true;
    fetch("/api/weather", { cache: "no-store" })
      .then(r => (r.status === 404 ? null : r.json()))
      .then(res => { if (alive) setView(summarizeWeather(res) as Summary); }, () => { if (alive) setView({ state: "error", text: "Weather unavailable", detail: "Please check again in a moment.", code: null, attribution: null, tone: "danger" }); });
    return () => { alive = false; };
  }, []);
  if (!view) return <p className="v2-weather v2-meta">Checking weather…</p>;
  const color = view.tone === "danger" ? "var(--v2-danger)" : view.tone === "unverified" ? "var(--v2-unverified)" : undefined;
  return (
    <div className="v2-weather">
      {view.detail ? (
        <details className="v2-weather-more">
          <summary style={{ color }}><WeatherIcon code={view.code} /><span>{view.text}</span><span className="v2-sr-only"> · details</span></summary>
          <span className="v2-meta">{view.detail}{view.attribution && <> · Source <a href={view.attribution.url} target="_blank" rel="noopener noreferrer">{view.attribution.name}</a> (CC BY 4.0)</>}</span>
        </details>
      ) : <span className="v2-weather-now" style={{ color }}>{view.text}</span>}
      {view.state === "not_connected" ? <Link className="v2-weather-src" href="/settings#weather-h">Choose a location</Link> : null}
    </div>
  );
}
