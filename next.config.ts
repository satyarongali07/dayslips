import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["pngjs", "pg"],
  outputFileTracingIncludes: {
    "/": ["./releases/**/*"],
    "/download": ["./releases/**/*"],
    "/api/desktop/version": ["./releases/**/*"],
    "/api/download/windows": ["./releases/**/*"],
    "/api/desktop/receipt": ["./public/fonts/**/*"],
    "/api/receipt/render": ["./public/fonts/**/*"],
    "/w/[token]": ["./public/fonts/**/*"],
    "/api/widget-script/[token]": ["./desktop-widget/DayslipWidget.ps1"],
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
    ];
  },
};

export default nextConfig;
