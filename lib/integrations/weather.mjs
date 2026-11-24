// Weather integration point (docs/contracts/weather.md). Provider Open-Meteo (CC BY 4.0); model estimate, not an observation.
// The client never calls the provider: only GET/PUT /api/weather*. States: not_connected | current | stale | unavailable.

/** WMO weather interpretation codes (Open-Meteo) → short Korean label. */
const WMO = [[0, "Clear"], [1, "Mostly clear"], [2, "Partly cloudy"], [3, "Cloudy"], [45, "Fog"], [48, "Fog"], [51, "Drizzle"], [53, "Drizzle"], [55, "Drizzle"], [56, "Freezing drizzle"], [57, "Freezing drizzle"], [61, "Rain"], [63, "Rain"], [65, "Heavy rain"], [66, "Freezing rain"], [67, "Freezing rain"], [71, "Snow"], [73, "Snow"], [75, "Heavy snow"], [77, "Snow grains"], [80, "Showers"], [81, "Showers"], [82, "Heavy showers"], [85, "Snow showers"], [86, "Snow showers"], [95, "Thunderstorm"], [96, "Thunderstorm, hail"], [99, "Thunderstorm, hail"]];
export function weatherLabel(code) {
  return new Map(WMO).get(code) ?? "Weather";
}

export function formatBasis(iso) {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Seoul", hour: "2-digit", minute: "2-digit", hour12: false }).format(d);
}

/** One-line summary for the home header; never invents a value. */
export function describeWeather(res) {
  if (!res || res.state === "not_connected" || !res.location) return { tone: "neutral", text: "Weather off", detail: "Choose a location in Settings to show it." };
  // No error code = the server skipped the lookup (1-minute per-user spacing, e.g. right after a region change), not a failure.
  if ((res.state === "unavailable" || !res.data) && !res.code) return { tone: "neutral", text: `Waiting for ${res.location.label} weather`, detail: "Weather is fetched at most once a minute. Refresh in a moment." };
  if (res.state === "unavailable" || !res.data) return { tone: "danger", text: `${res.location.label} weather unavailable`, detail: "No saved reading, or it is out of date." };
  const d = res.data;
  const basis = formatBasis(d.basisAt);
  const text = `${res.location.label} ${Math.round(d.temperature)}° ${weatherLabel(d.weatherCode)}`;
  const detail = `Feels like ${Math.round(d.feelsLike)}° · Rain ${d.precipitation} mm · ${basis ? `as of ${basis}` : "time unknown"}${res.state === "stale" ? " · out of date" : ""}`;
  return { tone: res.state === "stale" ? "unverified" : "neutral", text, detail, attribution: d.attribution ?? null, source: d.source };
}

/** Compact home weather: "화성시 18° · 맑음" plus a detail line for the expandable part. Never invents a value. */
export function koreanWeatherLabel(code) {
  if (code === 0) return "맑음";
  if (code === 1) return "대체로 맑음";
  if (code === 2) return "구름 조금";
  if (code === 3) return "흐림";
  if (code === 45 || code === 48) return "안개";
  if (code >= 51 && code <= 57) return "이슬비";
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return "눈";
  if (code >= 95) return "뇌우";
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return "비";
  return "날씨";
}

export function summarizeWeather(res) {
  if (!res || res.state === "not_connected" || !res.location) return { state: "not_connected", text: "날씨 꺼짐", detail: null, code: null, attribution: null, tone: "neutral" };
  if (res.state === "unavailable" || !res.data) return { state: "unavailable", text: res.code ? `${res.location.label} 날씨 확인 불가` : `${res.location.label} 날씨 기다리는 중`, detail: res.code ? "저장된 날씨 정보가 없거나 오래되었어요." : "잠시 후 다시 확인해 주세요. 날씨는 분당 한 번 갱신돼요.", code: null, attribution: null, tone: res.code ? "danger" : "neutral" };
  const d = res.data, basis = formatBasis(d.basisAt);
  return {
    state: res.state, code: d.weatherCode,
    text: `${res.location.label} ${Math.round(d.temperature)}° · ${koreanWeatherLabel(d.weatherCode)}`,
    detail: `체감 ${Math.round(d.feelsLike)}° · 강수 ${d.precipitation} mm · ${basis ? `${basis} 기준` : "기준 시각 미확인"}${res.state === "stale" ? " · 이전 정보" : ""}`,
    attribution: d.attribution ?? null, tone: res.state === "stale" ? "unverified" : "neutral",
  };
}
