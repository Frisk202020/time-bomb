import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: false,
  agentRules: false,
  experimental: {
    agentUpgrade: false,
    agentFeedback: false
  }
};

export default nextConfig;
