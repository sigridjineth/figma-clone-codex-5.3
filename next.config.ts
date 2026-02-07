import type { NextConfig } from "next";
import path from "node:path";

const nextConfig: NextConfig = {
  // Prevent Next.js from choosing a different workspace root when multiple
  // lockfiles exist on the machine.
  outputFileTracingRoot: path.join(__dirname),
  webpack(config) {
    // CanvasKit's UMD bundle contains a Node-only `require("fs")` branch.
    // Webpack tries to resolve it even though it is never executed in the browser.
    config.resolve.fallback = {
      ...(config.resolve.fallback ?? {}),
      fs: false,
      path: false,
    };
    return config;
  },
};

export default nextConfig;
