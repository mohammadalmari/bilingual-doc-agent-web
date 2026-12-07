import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  // The container image (Dockerfile) runs a server with only the files it
  // uses. Only its build asks for one: `next start` warns on a standalone
  // build, and the browser tests start the app that way.
  output: process.env.STANDALONE_BUILD === "1" ? "standalone" : undefined,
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
};

export default nextConfig;
