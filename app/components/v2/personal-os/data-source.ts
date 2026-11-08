import { createHttpAdapter, parseFaultSpec } from "@/lib/personal-os/http-adapter.mjs";
import type { PersonalOsAdapter } from "./types";
export const PERSONAL_OS_SOURCE = "live";
export function localFault(method: string) {
  if (typeof window === "undefined" || !["localhost", "127.0.0.1", "[::1]"].includes(window.location.hostname)) return null;
  try { return parseFaultSpec(localStorage.getItem("personal-os:fault"))?.(method) ?? null; } catch { return null; }
}
export function resolveSource() { return PERSONAL_OS_SOURCE; }
export function createAdapter(_today: string): PersonalOsAdapter {
  return createHttpAdapter({ fault: localFault }) as unknown as PersonalOsAdapter;
}
