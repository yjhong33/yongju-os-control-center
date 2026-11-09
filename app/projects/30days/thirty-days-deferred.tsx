"use client";
import dynamic from "next/dynamic";

const Screen = dynamic(() => import("@/app/components/v2/personal-os/thirty-days-screen"), {
  ssr: false,
  loading: ({ error, retry }) => <main className="v2-content" aria-busy={!error}>{error ? <><p role="alert">Couldn’t load this screen.</p><button type="button" onClick={retry}>Try again</button></> : <p role="status" data-private-shell-loading="">Loading…</p>}</main>,
});

export default function DeferredThirtyDays() { return <Screen />; }
