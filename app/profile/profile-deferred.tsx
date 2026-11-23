"use client";
import dynamic from "next/dynamic";
import ShellSkeleton from "../components/v2/shell-skeleton";
const Screen = dynamic(() => import("./profile-screen"), {
  ssr: false,
  loading: ({ error, retry }) => <ShellSkeleton active="settings" error={error} retry={retry} />,
});
export default function Deferred() { return <Screen />; }
