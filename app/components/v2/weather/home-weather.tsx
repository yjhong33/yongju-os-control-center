"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { describeWeather } from "@/lib/integrations/weather.mjs";

/** Home header weather from GET /api/weather (server cache, Open-Meteo). Shows source and base time; never a sample value. */
export default function HomeWeather() {
  const [view, setView] = useState<{ text: string; detail: string; tone: string; attribution?: { name: string; url: string; license?: string } | null } | null>(null);
  useEffect(() => {
    let alive = true;
    fetch("/api/weather", { cache: "no-store" })
      .then(r => (r.status === 404 ? null : r.json()))
      .then(res => { if (alive) setView(describeWeather(res)); }, () => { if (alive) setView({ tone: "danger", text: "날씨를 불러오지 못함", detail: "잠시 후 다시 확인해 주세요." }); });
    return () => { alive = false; };
  }, []);
  if (!view) return <p className="v2-meta" style={{ margin: "2px 0 0" }}>날씨 확인 중…</p>;
  return (
    <p className="v2-meta" style={{ margin: "2px 0 0", color: view.tone === "danger" ? "var(--v2-danger)" : undefined }}>
      <span style={{ fontWeight: 700, color: "var(--v2-text-2)" }}>{view.text}</span> · {view.detail}
      {view.attribution ? <> · <a href={view.attribution.url} target="_blank" rel="noopener noreferrer">{view.attribution.name}</a></> : view.text === "날씨 미연결" ? <> · <Link href="/settings#weather-h">지역 선택</Link></> : null}
    </p>
  );
}
