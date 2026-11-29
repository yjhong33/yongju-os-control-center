/**
 * "Use my location" for Home weather (friends' onboarding and My page, 2026-11-23).
 * Asks the browser for permission, rounds to ~1 km (two decimals) and saves it through the existing
 * PUT /api/weather/location contract. Nothing else is sent anywhere. The label is the city, found on the device
 * (place-name.ts, 2026-11-28); "현재 위치" only outside Korea.
 */
import { placeName } from "./place-name";

/** The label "Use my location" saved before city names existed (still used outside Korea). Stored data, not UI copy. */
export const GENERIC_PLACE = "현재 위치";

export type LocationResult = "saved" | "denied" | "unavailable" | "failed";

function position(maximumAge = 0): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === "undefined" || !navigator.geolocation) { reject({ code: -1 }); return; }
    navigator.geolocation.getCurrentPosition(resolve, reject, { enableHighAccuracy: false, timeout: 15000, maximumAge });
  });
}

/**
 * Following the person (2026-11-29, user: "the friends' app weather location doesn't update"): a place chosen with "Use my
 * location" now follows them. On this device only ("yj-weather-follow": "1" follow, "0" a city picked in Settings), Home
 * re-reads the position when the app opens and then once an hour — only when location permission is already granted, never asking — and
 * saves the new city when they have moved more than 2 km. Before this, a tap re-used a position up to 10 minutes old, so
 * setting it again after a move kept the old city.
 */
const FOLLOW_KEY = "yj-weather-follow", FOLLOW_AT_KEY = "yj-weather-follow-at", FOLLOW_EVERY = 60 * 60_000, MOVED_KM = 2;
const store = { get: (k: string) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } } };
export const setFollowLocation = (on: boolean) => store.set(FOLLOW_KEY, on ? "1" : "0");
const km = (a: { latitude: number; longitude: number }, b: { latitude: number; longitude: number }) => {
  const r = Math.PI / 180, dLat = (b.latitude - a.latitude) * r, dLon = (b.longitude - a.longitude) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.latitude * r) * Math.cos(b.latitude * r) * Math.sin(dLon / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
};
async function granted(): Promise<boolean> {
  try { return (await navigator.permissions?.query({ name: "geolocation" as PermissionName }))?.state === "granted"; } catch { return false; }
}

/** Home: the saved place, moved to where the person is now when it follows them. Returns the new place, or null. */
/** `force`: the app was just opened, so the hourly limit doesn't apply (2026-11-29, user: "on open and once an hour"). */
export async function followLocation(saved: Saved, force = false): Promise<Saved | null> {
  let mode = store.get(FOLLOW_KEY);
  if (mode === null) { // saved before this existed: a Settings city has that city's exact coordinates
    const presets = await fetch("/api/weather/locations", { credentials: "same-origin", cache: "no-store" }).then(r => r.ok ? r.json() : null).catch(() => null) as { items?: Array<{ latitude: number; longitude: number }> } | null;
    if (!presets?.items) return null;
    mode = presets.items.some(l => l.latitude === saved.latitude && l.longitude === saved.longitude) ? "0" : "1";
    store.set(FOLLOW_KEY, mode);
  }
  if (mode !== "1" || !force && Date.now() - Number(store.get(FOLLOW_AT_KEY) ?? 0) < FOLLOW_EVERY || !(await granted())) return null;
  store.set(FOLLOW_AT_KEY, String(Date.now()));
  let here: GeolocationPosition;
  try { here = await position(0); } catch { return null; }
  const round = (value: number) => Math.round(value * 100) / 100;
  const next = { latitude: round(here.coords.latitude), longitude: round(here.coords.longitude) };
  if (km(saved, next) < MOVED_KM) return null;
  const city = await placeName(next.latitude, next.longitude);
  try { return await put(city ?? GENERIC_PLACE, next.latitude, next.longitude, saved.version); } catch { return null; }
}

type Saved = { label: string; latitude: number; longitude: number; version: number };

async function put(label: string, latitude: number, longitude: number, expectedVersion: number): Promise<Saved | null> {
  const response = await fetch("/api/weather/location", {
    method: "PUT", credentials: "same-origin", cache: "no-store", headers: { "content-type": "application/json" },
    body: JSON.stringify({ label, latitude, longitude, expectedVersion }),
  });
  if (!response.ok) return null;
  const body = await response.json().catch(() => null) as { location?: Saved } | null;
  return body?.location ?? { label, latitude, longitude, version: expectedVersion + 1 };
}

export async function saveCurrentLocation(): Promise<{ result: LocationResult; label?: string }> {
  let place: GeolocationPosition;
  try { place = await position(); }
  catch (error) { return { result: (error as { code?: number }).code === 1 ? "denied" : "unavailable" }; }
  const round = (value: number) => Math.round(value * 100) / 100;
  const latitude = round(place.coords.latitude), longitude = round(place.coords.longitude);
  try {
    const [current, city] = await Promise.all([
      fetch("/api/weather/location", { credentials: "same-origin", cache: "no-store" }).then(r => r.ok ? r.json() : null) as Promise<{ location?: { version?: number } | null } | null>,
      placeName(latitude, longitude),
    ]);
    const saved = await put(city ?? GENERIC_PLACE, latitude, longitude, current?.location?.version ?? 0);
    if (saved) { setFollowLocation(true); store.set(FOLLOW_AT_KEY, String(Date.now())); }
    return saved ? { result: "saved", label: saved.label } : { result: "failed" };
  } catch { return { result: "failed" }; }
}

/**
 * A position saved as "현재 위치" before city names existed gets its city once, through the same contract, so Home,
 * My page and Settings all say it. Returns the label to show (the city when found, else the saved label).
 */
export async function upgradeGenericLabel(location: Saved): Promise<string> {
  if (location.label !== GENERIC_PLACE) return location.label;
  const city = await placeName(location.latitude, location.longitude);
  if (!city) return location.label;
  try { await put(city, location.latitude, location.longitude, location.version); } catch { /* shown anyway; saved next time */ }
  return city;
}
