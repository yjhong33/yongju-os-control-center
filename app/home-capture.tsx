"use client";
import {ListTodo} from "lucide-react";
import {openTasks} from "./components/v2/tasks/task-composer";
import {useHydrated} from "./components/v2/use-hydrated";
/** Top-level Tasks entry; legacy #capture is handled by the one Tasks dialog. */
export default function HomeCapture(){const ready=useHydrated();return <button type="button" disabled={!ready} className="v2-btn v2-btn-soft v2-capture-btn" aria-label="New task" onClick={()=>openTasks()}><ListTodo size={16} aria-hidden="true"/>Tasks</button>;}
