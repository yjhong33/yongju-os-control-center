/**
 * "Use my location" for Home weather (friends' onboarding and My page, 2026-11-23).
 * Asks the browser for permission, rounds to ~1 km (two decimals) and saves it through the existing
 * PUT /api/weather/location contract. Nothing else is sent anywhere.
 */
export type LocationResult = "saved" | "denied" | "unavailable" | "failed";

function position(): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === "undefined" || !navigator.geolocation) { reject({ code: -1 }); return; }
    navigator.geolocation.getCurrentPosition(resolve, reject, { enableHighAccuracy: false, timeout: 15000, maximumAge: 600000 });
  });
}

export async function saveCurrentLocation(label = "현재 위치"): Promise<LocationResult> {
  let place: GeolocationPosition;
  try { place = await position(); }
  catch (error) { return (error as { code?: number }).code === 1 ? "denied" : "unavailable"; }
  const round = (value: number) => Math.round(value * 100) / 100;
  try {
    const current = await fetch("/api/weather/location", { credentials: "same-origin", cache: "no-store" }).then(r => r.ok ? r.json() : null) as { location?: { version?: number } | null } | null;
    const response = await fetch("/api/weather/location", {
      method: "PUT", credentials: "same-origin", cache: "no-store", headers: { "content-type": "application/json" },
      body: JSON.stringify({ label, latitude: round(place.coords.latitude), longitude: round(place.coords.longitude), expectedVersion: current?.location?.version ?? 0 }),
    });
    return response.ok ? "saved" : "failed";
  } catch { return "failed"; }
}
