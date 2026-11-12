"use client";
import dynamic from "next/dynamic";
import ShellSkeleton from "@/app/components/v2/shell-skeleton";

const Screen = dynamic(() => import("@/app/components/v2/personal-os/thirty-days-screen"), {
  ssr: false,
  loading: ({ error, retry }) => <ShellSkeleton active="projects" error={error} retry={retry} />,
});

export default function DeferredThirtyDays() { return <Screen />; }
