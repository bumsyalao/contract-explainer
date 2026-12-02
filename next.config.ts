import type { NextConfig } from "next";
import { securityHeaders } from "./src/lib/security-headers";

const nextConfig: NextConfig = {
  // Cache Components and partial prefetching are off on purpose. They do not run on Cloudflare Workers
  // yet (pages return a 500), and this app uses none of what they add. See DECISIONS.md, D21.
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders({ dev: process.env.NODE_ENV !== "production" }) }];
  },
};

export default nextConfig;
