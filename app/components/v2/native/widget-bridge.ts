"use client";
import { thirtyDaysApi } from "@/app/components/v2/personal-os/thirty-days-data";

/**
 * The iPhone app's Home Screen widget "오늘 지킨 일" (apps/ios-shell, 2026-12-23, user: "make the 오늘 지킨 일 part a
 * widget, keeping its design"). Inside the native shell, Capacitor's bridge offers the plugin "WidgetBridge":
 * Home hands it the card it shows, and saves taps made on the widget with this page's own session. In a browser
 * there is no bridge and every call here does nothing.
 */
export type WidgetItem = { id: string; label: string; done: boolean; icon: string; hue: string; weekdays: number };
export type WidgetChallenge = { id: string; title: string; start: string; end: string; date: string; href: string; items: WidgetItem[]; schedule: WidgetItem[] };
type Pending = { itemId: string; date: string; done: boolean; at: number };
type Bridge = {
  publish(options: { json: string }): Promise<void>;
  order(options: { ids: string[] }): Promise<void>;
  pending(): Promise<{ json: string }>;
  ack(options: { json: string }): Promise<void>;
};
type CapacitorGlobal = { isNativePlatform?: () => boolean; registerPlugin?: <T>(name: string) => T; Plugins?: Record<string, unknown> };

let bridge: Bridge | null | undefined;
function widgetBridge(): Bridge | null {
  if (bridge !== undefined) return bridge;
  const cap = typeof window === "undefined" ? undefined : (window as unknown as { Capacitor?: CapacitorGlobal }).Capacitor;
  if (!cap?.isNativePlatform?.()) return (bridge = null);
  bridge = (cap.registerPlugin?.<Bridge>("WidgetBridge") ?? cap.Plugins?.WidgetBridge as Bridge | undefined) ?? null;
  return bridge;
}

const last = new Map<string, string>();
/** Save one challenge's day for the widget; the same day twice is sent once. */
export function publishWidgetDay(challenge: WidgetChallenge) {
  const b = widgetBridge();
  if (!b) return;
  const json = JSON.stringify(challenge);
  if (last.get(challenge.id) === json) return;
  last.set(challenge.id, json);
  void b.publish({ json }).catch(() => last.delete(challenge.id));
}

/** The challenges running today, in Home's order; the widget forgets the others. */
export function orderWidget(ids: string[]) {
  const b = widgetBridge();
  if (b && ids.length > 0) void b.order({ ids }).catch(() => undefined);
}

let flushing: Promise<number> | null = null;
/**
 * Save the taps made on the widget since the app was last open. A tap the server refuses for good (the day can no
 * longer be changed, the item is gone) is dropped; one that failed for now stays for the next time.
 * Returns how many were saved.
 */
export function flushWidgetChecks(): Promise<number> {
  const b = widgetBridge();
  if (!b) return Promise.resolve(0);
  flushing ??= (async () => {
    try {
      const list = JSON.parse((await b.pending()).json) as Pending[];
      const settled: Pending[] = [];
      let saved = 0;
      for (const tap of list) {
        try { await thirtyDaysApi.check(tap.itemId, tap.date, tap.done); settled.push(tap); saved++; }
        catch (error) {
          const status = (error as { status?: number }).status ?? 0;
          if (status >= 400 && status < 500 && status !== 401 && status !== 408 && status !== 429) settled.push(tap);
        }
      }
      if (settled.length) await b.ack({ json: JSON.stringify(settled) });
      return saved;
    } catch { return 0; }
    finally { flushing = null; }
  })();
  return flushing;
}
