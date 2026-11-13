import Deferred from "./attention-deferred";

// Data-free shell; the private Worker authenticates this route before serving it (NA-01 Attention tab).
export const dynamic = "force-static";
export default function AttentionPage() { return <Deferred />; }
