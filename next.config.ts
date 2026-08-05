import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["playwright", "@prisma/adapter-better-sqlite3", "better-sqlite3"],
};

export default nextConfig;
