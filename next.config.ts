import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Responsiveness (2026-11-16): reuse a visited screen's page payload when returning to it, instead of asking the
  // server again on every dock tap. Screens are data-free shells that read their own data, so this never serves stale
  // records; a later mutation still calls its own refresh.
  experimental: { staleTimes: { dynamic: 120, static: 600 } },
};

export default nextConfig;
