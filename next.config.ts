import type { NextConfig } from "next";

const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,

  // Compile Three.js add-ons through the same pipeline as the scene components.
  transpilePackages: ["three"],

  images: {
    formats: ["image/avif", "image/webp"],
    // Default quality for menu cards and higher detail for the hero poster.
    qualities: [75, 90],
  },
} satisfies NextConfig;

export default nextConfig;
