import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async redirects() {
    return [
      // Every page is under its interface language. Until a person can
      // choose one, the bare address opens the English interface. Not
      // permanent, so a browser doesn't remember it once that changes.
      { source: "/", destination: "/en", permanent: false },
    ];
  },
};

export default nextConfig;
