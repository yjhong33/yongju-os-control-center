"use client";
import dynamic from "next/dynamic";
import LaunchScreen from "./components/v2/launch-screen";
const Screen = dynamic(() => import("./home-screen"), {
  ssr: false,
  loading: ({error, retry}) => error ? <main className="v2-content"><p role="alert">Couldn’t load this screen.</p><button type="button" onClick={retry}>Try again</button></main> : <LaunchScreen />,
});
export default function Deferred({refreshKey}:{refreshKey:number}) { return <Screen refreshKey={refreshKey} />; }
