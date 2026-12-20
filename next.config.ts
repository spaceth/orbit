import type { NextConfig } from "next";
import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";

const ARCHIVE_HOSTS = [
  { type: "host" as const, value: "data.orbit.spaceth.co" },
  { type: "host" as const, value: "data.orbit.localhost" },
];

const nextConfig: NextConfig = {
  allowedDevOrigins: ["127.0.0.1"],
  async rewrites() {
    return {
      beforeFiles: ARCHIVE_HOSTS.flatMap((host) => [
        {
          source: "/",
          has: [host],
          destination: "/archive",
        },
        {
          source: "/satellites/:noradId",
          has: [host],
          destination: "/archive/satellites/:noradId",
        },
      ]),
    };
  },
};

export default nextConfig;

initOpenNextCloudflareForDev({ remoteBindings: true });
