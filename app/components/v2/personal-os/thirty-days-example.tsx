"use client";
import { useMemo } from "react";
import { DEMO_ANCHOR, demoState } from "@/lib/guest/demo.mjs";
import LocalInsights from "../guest/local-insights";
import type { ExampleFocus } from "./thirty-days-insight-panels";

/**
 * 예시 보기 (VALUE-PREVIEW-02): the insight panels filled with the frozen, fictional demo records (lib/guest/demo.mjs).
 * Read-only and local: no account API, no stored state; the sheet title marks it as an example.
 */
export default function ThirtyDaysExample({ focus }: { focus: ExampleFocus }) {
  const state = useMemo(() => demoState(), []);
  return <div className="v2-30d-example" data-source="sample">
    <LocalInsights state={state} days={30} today={DEMO_ANCHOR} example focus={focus} />
  </div>;
}
