import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Static export: required by Capacitor (the Android app serves the
  // generated `out/` folder; there is no Node.js server at runtime).
  output: "export",
  // The default image optimizer needs a server, which a static export lacks.
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
