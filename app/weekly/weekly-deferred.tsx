"use client";
import dynamic from "next/dynamic";
import ShellSkeleton from "@/app/components/v2/shell-skeleton";
const Screen=dynamic(()=>import("./weekly-screen"),{ssr:false,loading: ({ error, retry }) => <ShellSkeleton active="home" error={error} retry={retry} />});
export default function Deferred(){return <Screen/>;}
