import { createDemoAdapter } from "@/lib/personal-os/demo-adapter.mjs";
import { createHttpAdapter, parseFaultSpec } from "@/lib/personal-os/http-adapter.mjs";
import type { PersonalOsAdapter } from "./types";

/**
 * Where Personal OS records live.
 *
 * "demo": in this browser tab's memory only (lib/personal-os/demo-adapter.mjs). The screen shows a “Demo · not saved”
 *         badge. Used until the Personal OS API (PR #50) is rebased onto this deployment branch — its routes and the
 *         personal_os_* tables do not exist here yet, so a live adapter would only get 404s.
 * "live": the authenticated API in docs/contracts/personal-os.md (lib/personal-os/http-adapter.mjs).
 *
 * Switch the default to "live" in the same change that lands the API. On localhost / 127.0.0.1 only (never on the
 * deployed origin) either can be forced with localStorage `personal-os:source` = "live" | "demo".
 */
export const PERSONAL_OS_SOURCE: "demo" | "live" = "demo";

const SOURCE_KEY = "personal-os:source";
// Local-only failure reproduction (inactive on any non-local host). In DevTools on localhost:
//   localStorage.setItem("personal-os:fault", "writes:500")   // network | 400 | 401 | 404 | 409 | 500; "writes:" = saves only
const FAULT_KEY = "personal-os:fault";

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);
/** Test switches only work on a local origin, so they can be used against the built worker but never in production. */
function readLocal(key: string): string | null {
  if (typeof window === "undefined" || !LOCAL_HOSTS.has(window.location.hostname)) return null;
  try { return window.localStorage.getItem(key); } catch { return null; }
}

/** Fault injector consulted on every request; always null on a non-local host. */
export function localFault(method: string) {
  return parseFaultSpec(readLocal(FAULT_KEY))?.(method) ?? null;
}

export function resolveSource(): "demo" | "live" {
  const forced = readLocal(SOURCE_KEY);
  return forced === "live" || forced === "demo" ? forced : PERSONAL_OS_SOURCE;
}

/** Wraps the demo adapter so the same local fault spec reproduces failures there too. */
function withFault(adapter: PersonalOsAdapter): PersonalOsAdapter {
  const fail = (method: string) => {
    const f = localFault(method);
    if (!f) return null;
    return Object.assign(new Error(`Local fault (${f.status || "network"})`), { status: f.status, code: "local_fault" });
  };
  const wrap = <A extends unknown[], R>(method: string, fn: (...args: A) => Promise<R>) => (...args: A) => {
    const error = fail(method);
    return error ? Promise.reject(error) : fn(...args);
  };
  return {
    kind: adapter.kind,
    load: wrap("GET", adapter.load.bind(adapter)),
    getHabits: wrap("GET", adapter.getHabits.bind(adapter)),
    createHabit: wrap("POST", adapter.createHabit.bind(adapter)),
    setHabitLog: wrap("PUT", adapter.setHabitLog.bind(adapter)),
    createTask: wrap("POST", adapter.createTask.bind(adapter)),
    updateTask: wrap("PATCH", adapter.updateTask.bind(adapter)),
    deleteTask: wrap("DELETE", adapter.deleteTask.bind(adapter)),
    saveReflection: wrap("PUT", adapter.saveReflection.bind(adapter)),
    saveDecision: wrap("PUT", adapter.saveDecision.bind(adapter)),
  };
}

export function createAdapter(today: string): PersonalOsAdapter {
  if (resolveSource() === "live") return createHttpAdapter({ fault: localFault }) as unknown as PersonalOsAdapter;
  return withFault(createDemoAdapter({ today, latencyMs: 350 }) as unknown as PersonalOsAdapter);
}
