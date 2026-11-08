import { createHttpAdapter, parseFaultSpec } from "@/lib/personal-os/http-adapter.mjs";
import type { PersonalOsAdapter } from "./types";

/**
 * Personal OS always reads and writes the authenticated D1 API (docs/contracts/personal-os.md). There is no demo source in
 * the app; lib/personal-os/demo-adapter.mjs is kept for unit tests only.
 *
 * Local-only failure reproduction (ignored on any non-local host). In DevTools on localhost:
 *   localStorage.setItem("personal-os:fault", "writes:500")   // network | 400 | 401 | 404 | 409 | 500; "writes:" = saves only
 */
const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);
export function localFault(method: string) {
  if (typeof window === "undefined" || !LOCAL_HOSTS.has(window.location.hostname)) return null;
  try { return parseFaultSpec(localStorage.getItem("personal-os:fault"))?.(method) ?? null; } catch { return null; }
}
export function createAdapter(): PersonalOsAdapter {
  return createHttpAdapter({ fault: localFault }) as unknown as PersonalOsAdapter;
}
