import Deferred from "./thirty-days-deferred";

// Data-free shell; the private Worker authenticates this route before serving it.
export const dynamic = "force-static";
export default function ThirtyDaysPage() { return <Deferred />; }
