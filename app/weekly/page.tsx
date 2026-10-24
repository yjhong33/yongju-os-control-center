import Deferred from "./weekly-deferred";
// Data-free build shell. All deployed HTML/RSC/assets are gateway-authenticated.
export const dynamic="force-static";
export default function Page(){return <Deferred/>;}
