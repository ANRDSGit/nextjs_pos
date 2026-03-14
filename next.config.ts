import type { NextConfig } from "next";
import path from "path";

const nextConfig: NextConfig = {
  output: 'standalone',
  transpilePackages: ['@prisma/client'],
  turbopack: {},
  webpack: (config) => {
    // Ensure webpack resolves modules from the project root, not the workspace root
    config.resolve.modules = [
      path.resolve(__dirname, 'node_modules'),
      'node_modules',
    ];
    return config;
  },
};

export default nextConfig;
