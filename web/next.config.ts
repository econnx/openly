import type { NextConfig } from "next";

// Static site: the pipeline updates ../data and the site is rebuilt.
// BASE_PATH is set when hosting under a sub-path (e.g. GitHub Pages /openly).
const nextConfig: NextConfig = {
  output: "export",
  trailingSlash: true,
  images: { unoptimized: true },
  basePath: process.env.BASE_PATH || "",
};

export default nextConfig;
