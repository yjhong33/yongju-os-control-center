"use client";
import dynamic from "next/dynamic";
import ShellSkeleton from "@/app/components/v2/shell-skeleton";

const Screen = dynamic(() => import("@/app/components/v2/attention/attention-screen"), {
  ssr: false,
  loading: ({ error, retry }) => <ShellSkeleton active="attention" error={error} retry={retry} />,
});

export default function DeferredAttention() { return <Screen />; }
