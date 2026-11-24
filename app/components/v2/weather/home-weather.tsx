"use client";
import { useT } from "@/app/components/v2/settings/preferences";

import Link from "next/link";
import "./dynamic-sky.css";
import { useEffect, useState } from "react";
import { Cloud, CloudOff, CloudDrizzle, CloudFog, CloudLightning, CloudRain, CloudSnow, CloudSun, Sun } from "lucide-react";
import { summarizeWeather } from "@/lib/integrations/weather.mjs";

type Summary = { state: string; text: string; detail: string | null; code: number | null; attribution: { name: string; url: string } | null; tone: string };

function WeatherIcon({ code }: { code: number | null }) {
  const props = { size: 16, "aria-hidden": true } as const;
  if (code === null) return <CloudOff {...props} />;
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
 * Home header weather from GET /api/weather (server cache, Open-Meteo), shown as one capsule under the date — e.g.
 * "Hwaseong 18° · Clear" (the place name is the user's saved label, kept as written). The CC BY 4.0 credit
 * (docs/contracts/weather.md) sits in the details with feels-like, precipitation and base time, one tap away, and in
 * Settings › Weather. Never a sample value. UX-10: every state has an icon, so the capsule keeps one shape.
 */
export default function HomeWeather() {
  const t = useT();
  const [view, setView] = useState<Summary | null>(null);
  useEffect(() => {
    let alive = true;
    fetch("/api/weather", { cache: "no-store" })
      .then(r => (r.status === 404 ? null : r.json()))
      .then(res => { if (alive) setView(summarizeWeather(res) as Summary); }, () => { if (alive) setView({ state: "error", text: "Weather unavailable", detail: "Please check again in a moment.", code: null, attribution: null, tone: "danger" }); });
    return () => { alive = false; };
  }, []);
  const [hour, setHour] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setHour(Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Seoul", hour: "2-digit", hourCycle: "h23" }).format(new Date())));
    tick(); const id = window.setInterval(tick, 60000); return () => window.clearInterval(id);
  }, []);
  const period = hour === null ? "day" : hour < 6 || hour >= 20 ? "night" : hour >= 16 ? "evening" : "day";
  const code = view?.code ?? null;
  const kind = code === null ? "unknown" : code === 45 || code === 48 ? "fog" : (code >= 71 && code <= 77) || code === 85 || code === 86 ? "snow" : code >= 51 || code >= 80 ? "rain" : code >= 2 ? "cloud" : "clear";
  const greeting = kind === "rain" ? t("A rainy sky", "비 내리는 하늘이에요") : kind === "snow" ? t("A snowy sky", "눈 내리는 하늘이에요") : kind === "fog" ? t("A misty sky", "안개 낀 하늘이에요") : period === "night" ? t("Good night", "편안한 밤이에요") : period === "evening" ? t("Good evening", "좋은 저녁이에요") : hour !== null && hour >= 12 ? t("Good afternoon", "좋은 오후예요") : t("Good morning", "좋은 아침이에요");
  const sky = <><div aria-hidden="true" className="curlio-sky" data-period={period} data-weather={kind}><i/><i/><i/><b/></div><p className="curlio-sky-greeting">{hour === null ? null : greeting}</p></>;
  if (!view) return <div className="v2-weather">{sky}<span className="v2-weather-pill v2-weather-now"><Cloud size={16} aria-hidden="true" /><span>{t("Checking weather…", "날씨 확인 중…")}</span></span></div>;
  const color = view.tone === "danger" ? "var(--v2-danger)" : view.tone === "unverified" ? "var(--v2-unverified)" : undefined;
  return (
    <div className="v2-weather">
      {sky}
      {view.detail ? (
        <details className="v2-weather-more">
          <summary><span className="v2-weather-pill" style={{ color }}><WeatherIcon code={view.code} /><span>{view.text === "Weather off" ? t("Weather off", "날씨 꺼짐") : view.text}</span></span><span className="v2-sr-only"> · details</span></summary>
          <span className="v2-meta">{view.detail}{view.attribution && <> · Source <a href={view.attribution.url} target="_blank" rel="noopener noreferrer">{view.attribution.name}</a> (CC BY 4.0)</>}</span>
        </details>
      ) : <span className="v2-weather-pill v2-weather-now" style={{ color }}><WeatherIcon code={view.code} /><span>{view.text === "Weather off" ? t("Weather off", "날씨 꺼짐") : view.text}</span></span>}
      {view.state === "not_connected" ? <Link className="v2-weather-src" href="/settings#weather-h">{t("Choose a location", "위치 정하기")}</Link> : null}
    </div>
  );
}
