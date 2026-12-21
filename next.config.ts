import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: false, // Phaser не любит двойной mount в dev
  output: "export",
  trailingSlash: true,
  assetPrefix: "/",
  images: {
    unoptimized: true,
  },
};

export default nextConfig;