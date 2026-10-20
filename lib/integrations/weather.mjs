// Weather integration point (docs/contracts/weather.md). Provider Open-Meteo (CC BY 4.0); model estimate, not an observation.
// The client never calls the provider: only GET/PUT /api/weather*. States: not_connected | current | stale | unavailable.

/** WMO weather interpretation codes (Open-Meteo) → short Korean label. */
const WMO = [[0, "맑음"], [1, "대체로 맑음"], [2, "구름 조금"], [3, "흐림"], [45, "안개"], [48, "안개"], [51, "이슬비"], [53, "이슬비"], [55, "이슬비"], [56, "어는 이슬비"], [57, "어는 이슬비"], [61, "비"], [63, "비"], [65, "강한 비"], [66, "어는 비"], [67, "어는 비"], [71, "눈"], [73, "눈"], [75, "강한 눈"], [77, "싸락눈"], [80, "소나기"], [81, "소나기"], [82, "강한 소나기"], [85, "눈 소나기"], [86, "눈 소나기"], [95, "뇌우"], [96, "뇌우·우박"], [99, "뇌우·우박"]];
export function weatherLabel(code) {
  return new Map(WMO).get(code) ?? "날씨 정보";
}

export function formatBasis(iso) {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", hour: "2-digit", minute: "2-digit", hour12: false }).format(d);
}

/** One-line summary for the home header; never invents a value. */
export function describeWeather(res) {
  if (!res || res.state === "not_connected" || !res.location) return { tone: "neutral", text: "날씨 미연결", detail: "설정에서 지역을 고르면 표시합니다." };
  // No error code = the server skipped the lookup (1-minute per-user spacing, e.g. right after a region change), not a failure.
  if ((res.state === "unavailable" || !res.data) && !res.code) return { tone: "neutral", text: `${res.location.label} 날씨 확인 대기`, detail: "조회는 1분 간격으로 합니다. 잠시 후 새로고침하면 표시됩니다." };
  if (res.state === "unavailable" || !res.data) return { tone: "danger", text: `${res.location.label} 날씨를 불러오지 못함`, detail: "저장된 값이 없거나 오래되었습니다." };
  const d = res.data;
  const basis = formatBasis(d.basisAt);
  const text = `${res.location.label} ${Math.round(d.temperature)}° ${weatherLabel(d.weatherCode)}`;
  const detail = `체감 ${Math.round(d.feelsLike)}° · 강수 ${d.precipitation}mm · ${basis ? `${basis} 기준` : "기준 시각 미상"}${res.state === "stale" ? " · 오래된 값" : ""}`;
  return { tone: res.state === "stale" ? "unverified" : "neutral", text, detail, attribution: d.attribution ?? null, source: d.source };
}

/** Compact home weather: "화성시 18° · 맑음" plus a detail line for the expandable part. Never invents a value. */
export function summarizeWeather(res) {
  if (!res || res.state === "not_connected" || !res.location) return { state: "not_connected", text: "날씨 미연결", detail: null, code: null, attribution: null, tone: "neutral" };
  if (res.state === "unavailable" || !res.data) return { state: "unavailable", text: res.code ? `${res.location.label} 날씨를 불러오지 못함` : `${res.location.label} 날씨 확인 대기`, detail: res.code ? "저장된 값이 없거나 오래되었습니다." : "조회는 1분 간격으로 합니다. 잠시 후 새로고침하면 표시됩니다.", code: null, attribution: null, tone: res.code ? "danger" : "neutral" };
  const d = res.data, basis = formatBasis(d.basisAt);
  return {
    state: res.state, code: d.weatherCode,
    text: `${res.location.label} ${Math.round(d.temperature)}° · ${weatherLabel(d.weatherCode)}`,
    detail: `체감 ${Math.round(d.feelsLike)}° · 강수 ${d.precipitation}mm · ${basis ? `${basis} 기준` : "기준 시각 미상"}${res.state === "stale" ? " · 오래된 값" : ""}`,
    attribution: d.attribution ?? null, tone: res.state === "stale" ? "unverified" : "neutral",
  };
}
