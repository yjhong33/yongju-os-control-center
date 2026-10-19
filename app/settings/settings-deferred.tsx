"use client";
import dynamic from "next/dynamic";
const Screen = dynamic(() => import("./settings-screen"), {
  ssr: false,
  loading: ({error, retry}) => <main className="v2-content" aria-busy={!error}>
    {error ? <><p role="alert">화면을 불러오지 못했습니다.</p><button type="button" onClick={retry}>다시 시도</button></> : <p role="status">화면 불러오는 중…</p>}
  </main>,
});
export default function Deferred() { return <Screen />; }
