import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  agentRules: false,
  distDir: process.env.CG_LOCAL_AUTH_BUILD === "1" ? ".next-local-auth" : ".next",
  // Authentication URLs contain one-time credentials. Keep diagnostics enabled.
  logging: { incomingRequests: { ignore: [/^\/auth\/(confirm|callback)(?:\?|$)/] } },

  async headers() {
    const nonce = process.env.CG_LOCAL_TEST_NONCE;
    if (process.env.CG_LOCAL_AUTH_TEST !== "1" || !nonce) return [];
    return [{ source: "/:path*", headers: [{ key: "X-ContractGraph-Local-Test", value: nonce }] }];
  },

  async redirects() {
    return ["apis","changes","dependencies","tests","settings"].map(section => ({
      source: "/"+section+"/:path*", destination: "/demo/"+section+"/:path*", permanent: false,
    }));
  },
  experimental: { agentUpgrade: false },
};
export default nextConfig;
