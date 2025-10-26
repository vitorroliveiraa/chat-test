import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Next 16: externalize heavy server-only packages
  serverExternalPackages: ["@xenova/transformers", "@lancedb/lancedb"],
  webpack: (config, { isServer }) => {
    // Avoid polyfilling Node built-ins on the client
    if (!isServer) {
      config.resolve = config.resolve || {};
      config.resolve.fallback = {
        ...(config.resolve.fallback || {}),
        fs: false,
        path: false,
        os: false,
      };
    }
    return config;
  },
};

export default nextConfig;
