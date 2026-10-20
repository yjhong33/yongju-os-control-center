import Deferred from "./projects-deferred";
// Data-free build shell. All deployed HTML/RSC/assets are gateway-authenticated (worker/cloudflare.ts).
export const dynamic = "force-static";
export default function Page() { return <Deferred />; }
