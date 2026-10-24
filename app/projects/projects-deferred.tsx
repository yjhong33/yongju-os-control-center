"use client";
import dynamic from "next/dynamic";
import ShellSkeleton from "../components/v2/shell-skeleton";
const Screen = dynamic(() => import("./projects-screen"), { ssr: false, loading: ({ error, retry }) => <ShellSkeleton active="projects" error={error} retry={retry} /> });
export default function Deferred() { return <Screen />; }
