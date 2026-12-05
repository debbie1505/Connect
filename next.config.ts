import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  // Dev server only: let a phone or another computer on the home network (http://192.168.x.x:3000)
  // load the app's code, not just localhost. Without it, buttons that load code on demand do nothing.
  allowedDevOrigins: ["192.168.*.*"],
  cacheComponents: true,
  partialPrefetching: true,
  experimental: {
    // LinkedIn Connections.csv upload (the action itself rejects files over 4 MB).
    serverActions: { bodySizeLimit: "5mb" },
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
