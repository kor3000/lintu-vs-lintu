import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    agentUpgrade: "security"
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "upload.wikimedia.org"
      },
      {
        protocol: "https",
        hostname: "inaturalist-open-data.**.amazonaws.com"
      }
    ]
  },
  cacheComponents: true,
  partialPrefetching: true
};

export default nextConfig;