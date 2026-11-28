/**
 * Home's sky follows the real sun (2026-11-28, user at 19:56: "it's night, but Home looks only half night"). The fixed
 * hours (evening 17–21) left a late-November 19:00 in dusk although Seoul has been dark since about 17:45. Sunrise and
 * sunset come from the NOAA solar equations for the date and place (Seoul unless a weather location is saved); twilight
 * is taken as 30 minutes (civil twilight is 26–33 minutes at Korea's latitudes).
 *   night   — from 30 min after sunset to 30 min before sunrise
 *   morning — from then until 11:00
 *   evening — the hour before sunset and the twilight after it
 *   day     — the rest
 */
export type Period = "morning" | "day" | "evening" | "night";
export const SEOUL = { latitude: 37.5665, longitude: 126.978 };
const TWILIGHT = 30, GOLDEN = 60;
const rad = Math.PI / 180;

/** Sunrise and sunset in minutes after midnight KST for an ISO date, or null where the sun doesn't rise or set. */
export function sunTimes(date: string, latitude = SEOUL.latitude, longitude = SEOUL.longitude): { sunrise: number; sunset: number } | null {
  const [y, m, d] = date.split("-").map(Number);
  const dayOfYear = (Date.UTC(y, m - 1, d) - Date.UTC(y, 0, 0)) / 86_400_000;
  const g = 2 * Math.PI / 365 * (dayOfYear - 1); // fractional year at noon is close enough for minutes
  const eqTime = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
  const decl = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
  const cosH = Math.cos(90.833 * rad) / (Math.cos(latitude * rad) * Math.cos(decl)) - Math.tan(latitude * rad) * Math.tan(decl);
  if (cosH < -1 || cosH > 1) return null;
  const ha = Math.acos(cosH) / rad;
  const noonUtc = 720 - 4 * longitude - eqTime; // minutes after 00:00 UTC
  return { sunrise: noonUtc - 4 * ha + 540, sunset: noonUtc + 4 * ha + 540 };
}

/** The sky's period at `minutes` after midnight KST on `date`. */
export function periodAt(date: string, minutes: number, place = SEOUL): Period {
  const sun = sunTimes(date, place.latitude, place.longitude) ?? { sunrise: 6 * 60, sunset: 18 * 60 };
  if (minutes < sun.sunrise - TWILIGHT || minutes >= sun.sunset + TWILIGHT) return "night";
  if (minutes >= sun.sunset - GOLDEN) return "evening";
  if (minutes < 11 * 60) return "morning";
  return "day";
}
