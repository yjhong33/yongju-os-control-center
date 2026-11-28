/**
 * City name for a saved weather position (2026-11-28, user: "Home should say the city, not 현재 위치").
 * Looked up on the device from Statistics Korea's 2013 municipal boundaries (southkorea/southkorea-maps, simplified,
 * ~22 KB gzipped, loaded only when needed), so the position is never sent to a geocoding service.
 * Metropolitan cities read as the city (서울, 부산 …), the rest as 시 / 군 (화성시, 양평군). Outside Korea: null.
 */
type Places = { labels: string[]; shapes: Array<[number, number[]]> };

let places: Promise<Places> | null = null;
const load = () => (places ??= import("./kr-places.json").then(module => (module.default ?? module) as unknown as Places));

/** Point in polygon over delta-encoded rings (1/1000°); a point just off the coast takes the nearest edge within ~6 km. */
export function placeIn(data: Places, latitude: number, longitude: number): string | null {
  const x = Math.round(longitude * 1000), y = Math.round(latitude * 1000);
  let nearest = -1, nearestDistance = Infinity;
  for (const [label, ring] of data.shapes) {
    let inside = false, px = 0, py = 0, prevX = 0, prevY = 0;
    for (let i = 0; i < ring.length; i += 2) {
      px += ring[i]; py += ring[i + 1];
      if (i > 0 && (py > y) !== (prevY > y) && x < (prevX - px) * (y - py) / (prevY - py) + px) inside = !inside;
      const distance = (px - x) ** 2 + (py - y) ** 2;
      if (distance < nearestDistance) { nearestDistance = distance; nearest = label; }
      prevX = px; prevY = py;
    }
    if (inside) return data.labels[label];
  }
  return nearest >= 0 && Math.sqrt(nearestDistance) <= 60 ? data.labels[nearest] : null;
}

export async function placeName(latitude: number, longitude: number): Promise<string | null> {
  try { return placeIn(await load(), latitude, longitude); } catch { return null; }
}
