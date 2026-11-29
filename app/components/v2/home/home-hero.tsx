"use client";
import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Cloud, CloudOff, CloudDrizzle, CloudFog, CloudLightning, CloudRain, CloudSnow, CloudSun, MapPin, Moon, Pencil, Sun } from "lucide-react";
import { summarizeWeather } from "@/lib/integrations/weather.mjs";
import { weekStartOf } from "@/lib/integrations/weekly-concept.mjs";
import { usePrivateRead } from "../private-read";
import ProjectSwatch from "../project/project-swatch";
import { WEEKLY_PROJECT_LIMIT } from "../weekly/weekly-limits";
import HomeProfilePhoto from "./home-profile-photo";
import Scenery from "./scenery";
import { DEFAULT_NAME, shownName, usePrefs, useT } from "../settings/preferences";
import { useProfileNameSync } from "../settings/profile-name";
import { IS_FRIENDS } from "@/lib/app-edition.mjs";
import { launch } from "../launch-screen";
import { HeroMentor } from "../mentor/mentor-note";
import "./scenery.css";
import "./home-hero.css";
import "../weather/dynamic-sky.css";
import { GENERIC_PLACE, followLocation, upgradeGenericLabel } from "../weather/current-location";
import { SEOUL, periodAt, type Period } from "./sun";

/**
 * Home hero (2026-11-24, user reference "컬리오 홈 화면 리디자인"): one calm block at the top — date, a greeting with the
 * person's name (onboarding / Settings › Name), the real weather, and this week's theme (written in place when empty).
 * Behind it a sky that follows the time of day (morning · day · evening · night) and the weather (clear · cloud · rain
 * · snow · fog) with slow CSS-only motion; still under Reduce motion. It reaches under the top bar and fades into the
 * page. A vector landscape (mountains, a tower and a city; scenery.tsx) sits on the horizon and changes with both.
 * The weather never shows a sample value: off or unavailable is said as such, with the place to set it.
 */
type Summary = { state: string; text: string; detail: string | null; code: number | null; attribution: { name: string; url: string } | null; tone: string };
type Concept = { title: string; body: string; projectIds?: string[]; version?: number };
type Kind = "clear" | "cloud" | "rain" | "snow" | "fog" | "storm" | "none";

/** The position is checked on the first Home of each app launch, whatever the hourly limit says. */
let launchChecked = false;
/** Minutes after midnight KST. */
const kstMinutes = () => { const [h, m] = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Seoul", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date()).split(":").map(Number); return h * 60 + m; };
export function weatherKind(code: number | null): Kind {
  if (code === null) return "none";
  if (code === 45 || code === 48) return "fog";
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return "snow";
  if (code >= 95) return "storm";
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) return "rain";
  return code >= 2 ? "cloud" : "clear";
}
/**
 * Greetings by the hour (2026-11-24, user: "several greetings, Korean and English, matched to the time; Good night only
 * at night"). One line per slot is picked from the date, so it stays the same all day and changes the next.
 */
type Slot = "dawn" | "morning" | "lunch" | "afternoon" | "evening" | "night";
export const slotOf = (hour: number): Slot => hour < 5 ? "dawn" : hour < 11 ? "morning" : hour < 14 ? "lunch" : hour < 17 ? "afternoon" : hour < 21 ? "evening" : "night";
export const GREETINGS: Record<Slot, Array<[string, string]>> = {
  dawn: [["Still up", "고요한 새벽이에요"], ["Quiet hours", "아직 깨어 있네요"], ["Late night", "늦은 밤이에요"]],
  morning: [["Good morning", "좋은 아침이에요"], ["Rise and shine", "상쾌한 아침이에요"], ["Fresh start", "오늘도 힘차게 시작해요"]],
  lunch: [["Enjoy your lunch", "점심 맛있게 드세요"], ["Midday break", "든든한 점심 챙기세요"], ["Good afternoon", "좋은 점심이에요"]],
  afternoon: [["Good afternoon", "좋은 오후예요"], ["Keep it going", "오후도 힘내요"], ["Tea time", "차 한잔 어때요"]],
  evening: [["Good evening", "좋은 저녁이에요"], ["Nice work today", "오늘도 수고했어요"], ["Easy evening", "편안한 저녁 보내세요"]],
  night: [["Good night", "편안한 밤이에요"], ["Rest well", "오늘 하루 고생했어요"], ["Sleep well", "푹 쉬어요"]],
};
export function greetingFor(hour: number, day: string): [string, string] {
  const pool = GREETINGS[slotOf(hour)];
  let h = 0; for (const c of day) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return pool[h % pool.length];
}
/**
 * The name in the greeting is exactly the one the person set (2026-11-25, user: "use the name each person set in
 * Settings › Profile"): no shortening and no stand-in. The friends' app has no default person, so with no name yet the
 * greeting has none.
 */
export function greetName(name: string) {
  const n = name.trim();
  return IS_FRIENDS && n === DEFAULT_NAME ? "" : n;
}

function WeatherIcon({ code, night }: { code: number | null; night: boolean }) {
  const props = { size: 14, "aria-hidden": true, strokeWidth: 2 } as const;
  if (code === null) return <CloudOff {...props} />;
  if (code === 0) return night ? <Moon {...props} /> : <Sun {...props} />;
  if (code <= 2) return <CloudSun {...props} />;
  if (code === 45 || code === 48) return <CloudFog {...props} />;
  if (code >= 51 && code <= 57) return <CloudDrizzle {...props} />;
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return <CloudRain {...props} />;
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return <CloudSnow {...props} />;
  if (code >= 95) return <CloudLightning {...props} />;
  return <Cloud {...props} />;
}

export default function HomeHero({ today, dateLabel, projects = [] }: { today: string; dateLabel: string; projects?: Array<{ id: string; title: string }> }) {
  const t = useT();
  useProfileNameSync(); // the account's name (onboarding, then Settings) is the one greeted
  const name = greetName(shownName(usePrefs()));
  const [minutes, setMinutes] = useState<number | null>(null);
  useEffect(() => { const tick = () => setMinutes(kstMinutes()); tick(); const id = window.setInterval(tick, 60_000); return () => window.clearInterval(id); }, []);
  const hour = minutes === null ? null : Math.floor(minutes / 60);
  // The sky follows sunrise and sunset at the weather location (Seoul until one is saved) — sun.ts, 2026-11-28.
  const [place, setPlace] = useState(SEOUL);
  const [weather, setWeather] = useState<Summary | null>(null);
  // Weather and a followed location (2026-11-29, user: "update when the app opens and once an hour"): read on every
  // visit; the position is checked on the app's first Home of this launch, and both are read again every hour while
  // the app is open, or on coming back to it after an hour.
  useEffect(() => {
    let alive = true, readAt = 0;
    const read = (force: boolean) => {
      readAt = Date.now();
      fetch("/api/weather", { cache: "no-store" })
        .then(r => (r.status === 404 ? null : r.json() as Promise<{ location?: { label: string; latitude: number; longitude: number; version: number } } | null>))
        // "현재 위치" saved before city names existed reads as the city (and is saved as it, once) — 2026-11-28.
        .then(res => { const at = res?.location; if (alive && at && Number.isFinite(at.latitude) && Number.isFinite(at.longitude)) setPlace({ latitude: at.latitude, longitude: at.longitude }); return res; })
        .then(async res => res?.location?.label === GENERIC_PLACE ? { ...res, location: { ...res.location, label: await upgradeGenericLabel(res.location) } } : res)
        .then(res => {
          if (!alive) return;
          setWeather(summarizeWeather(res) as Summary);
          // A place set with "Use my location" follows the person: moved more than 2 km → saved and read again.
          if (res?.location) void followLocation(res.location, force).then(moved => {
            if (!moved || !alive) return;
            setPlace({ latitude: moved.latitude, longitude: moved.longitude });
            fetch("/api/weather", { cache: "no-store" }).then(r => r.ok ? r.json() : null).then(next => { if (alive && next) setWeather(summarizeWeather(next) as Summary); }, () => undefined);
          });
        }, () => { if (alive) setWeather({ state: "error", text: t("Weather unavailable", "날씨 확인 불가"), detail: null, code: null, attribution: null, tone: "danger" }); });
    };
    read(!launchChecked);
    launchChecked = true;
    const HOUR = 60 * 60_000;
    const timer = window.setInterval(() => { if (document.visibilityState === "visible") read(true); }, HOUR);
    const back = () => { if (document.visibilityState === "visible" && Date.now() - readAt >= HOUR) read(true); };
    document.addEventListener("visibilitychange", back);
    return () => { alive = false; window.clearInterval(timer); document.removeEventListener("visibilitychange", back); };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- set up once per visit
  }, []);
  const period: Period = minutes === null ? "day" : periodAt(today, minutes, place);
  // Under the status bar (2026-11-25, user: "the top still looks blurred"): an installed iPhone app softens the strip under
  // the status bar toward the page colour, which read as a pale blurred band over the sky. While Home sits at the top,
  // the page colour is the sky's own top colour (dimmed like the sky in night mode), so that strip blends into the sky.
  const heroRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = heroRef.current, root = document.documentElement;
    if (!el) return;
    // The status bar colour (theme-color) follows too: iOS tints the soft edge under the status bar with it, which still
    // read as a pale haze over the sky (2026-11-25). Sky colour at the top of Home; the page colour once scrolled or away.
    const meta = document.querySelector<HTMLMetaElement>("meta[name=theme-color]");
    const pageColour = () => root.dataset.theme === "dark" ? "#15141E" : "#F5F4F9";
    const setBar = (colour: string) => {
      if (!meta) return;
      if (typeof launch.bar === "string") launch.bar = colour; // the start screen is up: it hands this back when it leaves
      else meta.setAttribute("content", colour);
    };
    const apply = () => {
      const hex = getComputedStyle(el).getPropertyValue("--hh-top").trim();
      const m = /^#([0-9a-f]{6})$/i.exec(hex);
      if (!m) return;
      const f = root.dataset.theme === "dark" && period === "night" ? .82 : 1; // night mode has its own day palette (home-hero.css)
      const n = parseInt(m[1], 16), c = [n >> 16, (n >> 8) & 255, n & 255].map(v => Math.round(v * f));
      const top = "#" + c.map(v => v.toString(16).padStart(2, "0")).join("");
      root.style.setProperty("--home-top", top);
      root.setAttribute("data-home-top", "");
      setBar(root.hasAttribute("data-scrolled") ? pageColour() : top);
    };
    apply();
    const watch = new MutationObserver(apply);
    watch.observe(root, { attributes: true, attributeFilter: ["data-theme", "data-scrolled"] });
    return () => { watch.disconnect(); root.removeAttribute("data-home-top"); root.style.removeProperty("--home-top"); setBar(pageColour()); };
  }, [period]);
  const kind = weatherKind(weather?.code ?? null);
  const greeting = hour === null ? "" : t(...greetingFor(hour, today));

  // This week's theme: shown, or written right here when there is none yet.
  const week = weekStartOf(today);
  const read = usePrivateRead<{ item: Concept | null }>(`/api/weekly-concepts?weekStart=${week}`);
  const item = read.data?.item ?? null;
  const [draft, setDraft] = useState("");
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const saveTheme = async (event: FormEvent) => {
    event.preventDefault();
    const title = draft.replace(/\s+/g, " ").trim().slice(0, 40);
    if (!title || saving) return;
    setSaving(true); setFailed(false);
    try {
      const r = await fetch("/api/weekly-concepts", { method: "PUT", credentials: "same-origin", headers: { "content-type": "application/json" }, body: JSON.stringify({ weekStart: week, title, body: "", expectedVersion: 0 }) });
      if (!r.ok) throw new Error(String(r.status));
      setDraft(""); read.retry();
    } catch { setFailed(true); } finally { setSaving(false); }
  };
  const linked = (item?.projectIds ?? []).map(id => projects.find(p => p.id === id)).filter((p): p is { id: string; title: string } => Boolean(p)).slice(0, WEEKLY_PROJECT_LIMIT);

  const weatherOff = !weather || weather.state === "not_connected";
  return <section ref={heroRef} className="home-hero" data-period={period} data-weather={kind} aria-labelledby="home-hero-greeting">
    <div className="home-hero-sky" aria-hidden="true">
      <span className="hh-glow" /><span className="hh-stars" />
      <span className="hh-cloud hh-c1" /><span className="hh-cloud hh-c2" /><span className="hh-cloud hh-c3" />
      <Scenery className="hh-scenery" animated /><span className="hh-mist" />
      <span className="fx-bokeh hh-bokeh">{Array.from({ length: 10 }, (_, i) => <i key={i} />)}</span>
      <span className="hh-rain" /><span className="hh-rain hh-rain2" /><span className="hh-snow" /><span className="hh-snow hh-snow2" /><span className="hh-fog" />
    </div>
    <div className="home-hero-top">
      <p className="home-hero-date v2-num">{dateLabel}</p>
      <div className="home-hero-weather">
        {!weather ? <span className="hh-chip"><Cloud size={14} aria-hidden="true" />{t("Checking weather…", "날씨 확인 중…")}</span>
          : weatherOff ? <Link href="/settings#weather-h" className="hh-chip hh-chip-link"><MapPin size={14} aria-hidden="true" />{t("Set your weather location", "날씨 위치 정하기")}</Link>
          : weather.detail ? <details className="hh-more"><summary className="hh-chip" data-tone={weather.tone}><WeatherIcon code={weather.code} night={period === "night"} />{weather.text}</summary>
              <span className="hh-detail">{weather.detail}{weather.attribution && <> · <a href={weather.attribution.url} target="_blank" rel="noopener noreferrer">{weather.attribution.name}</a> (CC BY 4.0)</>}</span></details>
          : <span className="hh-chip" data-tone={weather.tone}><WeatherIcon code={weather.code} night={period === "night"} />{weather.text}</span>}
      </div>
    </div>
    <div className="home-hero-head">
      <h1 id="home-hero-greeting" className="home-hero-greeting">{hour === null ? "\u00a0" : <>{greeting}{name && <>,<br />{t(name, `${name}님`)}</>}</>}</h1>
      <HomeProfilePhoto />
    </div>
    <HeroMentor className="hh-mentor" />
    <div className="home-hero-week" aria-label={t("This week's theme", "이번 주 테마")}>
      <span className="hh-week-label">{t("This week", "이번 주")}</span>
      {item ? <>
        <Link href={`/weekly?week=${week}`} className="hh-week-title" aria-label={`${t("This week's theme", "이번 주 테마")}: ${item.title}. ${t("Edit", "편집")}`}>
          <span>{item.title}</span><Pencil size={14} aria-hidden="true" />
        </Link>
        {linked.length > 0 && <span className="hh-week-projects">{linked.map(p => <Link key={p.id} href={`/projects?id=${encodeURIComponent(p.id)}`} className="v2-weekly-project"><ProjectSwatch projectId={p.id} size={11} /><span>{p.title}</span></Link>)}</span>}
      </> : read.data ? <form className="hh-week-form" onSubmit={event => void saveTheme(event)}>
        <label htmlFor="hh-week-input" className="v2-sr-only">{t("This week's theme", "이번 주 테마")}</label>
        <input id="hh-week-input" value={draft} maxLength={40} enterKeyHint="done" autoComplete="off" placeholder={week === today ? t("A new week. What will it be?", "새 한 주, 어떤 주로 만들까요?") : t("What kind of week will it be?", "어떤 한 주로 만들까요?")} onChange={event => setDraft(event.target.value)} readOnly={saving} />
        {draft.trim() && <button type="submit" disabled={saving}>{saving ? t("Saving…", "저장 중…") : t("Save", "저장")}</button>}
      </form> : read.error ? <button type="button" className="hh-week-retry" onClick={() => read.retry()}>{t("Couldn’t load · Try again", "불러오지 못했어요 · 다시 시도")}</button>
        : <span className="hh-week-wait" />}
      {failed && <span className="hh-week-error" role="alert">{t("Couldn’t save. Try again.", "저장하지 못했어요. 다시 시도해 주세요.")}</span>}
    </div>
  </section>;
}
