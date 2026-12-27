import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  agentRules: false,
  distDir: process.env.CG_LOCAL_AUTH_BUILD === "1" ? ".next-local-auth" : ".next",
  // Authentication URLs contain one-time credentials. Keep diagnostics enabled.
  logging: { incomingRequests: { ignore: [/^\/auth\/(confirm|callback)(?:\?|$)/] } },

  async redirects() {
    return ["apis","changes","dependencies","tests","settings"].map(section => ({
      source: "/"+section+"/:path*", destination: "/demo/"+section+"/:path*", permanent: false,
    }));
  },
  experimental: { agentUpgrade: false },
};
export default nextConfig;
