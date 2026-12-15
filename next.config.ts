import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The site CSS compiler (lib/site/css.ts) reads Tailwind's CSS files and loads a
  // native module at runtime, so it runs from node_modules instead of the bundle.
  serverExternalPackages: ["@tailwindcss/node", "lightningcss"],
  // Tailwind's CSS files are read from disk by that compiler, so tracing can't see them.
  outputFileTracingIncludes: {
    "/**": ["./node_modules/tailwindcss/{index,theme,preflight,utilities}.css"],
  },
  // This is required to support PostHog trailing slash API requests
  skipTrailingSlashRedirect: true,
  experimental: {
    agentFeedback: true,
  },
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
