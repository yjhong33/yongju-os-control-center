import HomeDeferred from "./home-deferred";
// No user data is rendered here. Every deployed request, including this built
// shell and its RSC/assets, must pass the Google gateway in worker/cloudflare.ts.
export const dynamic = "force-static";
export default function Home() { return <HomeDeferred refreshKey={0} />; }
