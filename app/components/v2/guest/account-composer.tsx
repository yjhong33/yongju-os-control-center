"use client";
import {usePathname} from "next/navigation";
import TaskComposer from "../tasks/task-composer";
/** Old account hash links must never open account records inside guest/example mode. */
export default function AccountComposer(){return usePathname()==='/guest'?null:<TaskComposer/>;}
