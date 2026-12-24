import { execSync } from "node:child_process";

import type { NextConfig } from "next";
import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";

function gitCommit(): string {
  if (process.env.NEXT_PUBLIC_GIT_COMMIT) {
    return process.env.NEXT_PUBLIC_GIT_COMMIT;
  }
  try {
    return execSync("git rev-parse HEAD", { encoding: "utf8" }).trim();
  } catch {
    return "unknown";
  }
}

const ARCHIVE_HOSTS = [
  { type: "host" as const, value: "data.orbit.spaceth.co" },
  { type: "host" as const, value: "data.orbit.localhost" },
];

const nextConfig: NextConfig = {
  allowedDevOrigins: ["127.0.0.1"],
  env: {
    NEXT_PUBLIC_GIT_COMMIT: gitCommit(),
  },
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
