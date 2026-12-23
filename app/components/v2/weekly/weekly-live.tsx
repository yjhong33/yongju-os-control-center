"use client";

import { useMemo } from "react";
import {usePrivateRead} from "../private-read";
import WeeklyView, { type WeeklySource } from "./weekly-view";
import { createWeeklyHttpSource } from "@/lib/integrations/weekly-concept.mjs";

/** /weekly on the real contract (GET/PUT /api/weekly-concepts). Falls back to review mode when the route is absent. */
export default function WeeklyLive(props: { weekStart: string; thisWeek: string; projects?: Array<{ id: string; title: string }> }) {
  const source = useMemo(() => createWeeklyHttpSource() as unknown as WeeklySource, []);
  const projects=usePrivateRead<{items:Array<{id:string;title:string}>}>("/api/projects");
  return <WeeklyView {...props} projects={props.projects??projects.data?.items??[]} source={source} />;
}
