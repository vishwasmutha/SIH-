import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  allowedDevOrigins: ["10.20.44.200", "192.168.0.194"],
  turbopack: {
    root: __dirname,
  },
};

export default nextConfig;
