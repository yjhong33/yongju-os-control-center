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

function position(): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === "undefined" || !navigator.geolocation) { reject({ code: -1 }); return; }
    navigator.geolocation.getCurrentPosition(resolve, reject, { enableHighAccuracy: false, timeout: 15000, maximumAge: 600000 });
  });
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
