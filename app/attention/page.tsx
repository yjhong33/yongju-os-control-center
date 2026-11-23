import Deferred from "./attention-deferred";
import FriendsRedirect from "./friends-redirect";
import { IS_FRIENDS } from "@/lib/app-edition.mjs";

// Data-free shell; the private Worker authenticates this route before serving it (NA-01 Attention tab).
export const dynamic = "force-static";
export default function AttentionPage() { return IS_FRIENDS ? <FriendsRedirect /> : <Deferred />; }
