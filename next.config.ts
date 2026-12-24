import type { NextConfig } from "next";

import { PROJECTS, projectImage } from "./lib/projects";

const ContentSecurityPolicy = [
  "default-src 'self'",
  // Next.js hydration and the inline JSON-LD block require inline scripts.
  // Vercel Analytics loads same-origin (/_vercel/insights) in production;
  // the allowed host serves only its local debug script.
  "script-src 'self' 'unsafe-inline' https://va.vercel-scripts.com",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "media-src 'self'",
  "font-src 'self'",
  "connect-src 'self'",
  // Click-to-play demo videos (components/trailer.tsx).
  "frame-src https://www.youtube-nocookie.com",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: ContentSecurityPolicy },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // The product pictures with their day in the address (lib/projects.ts), and no other image.
  images: {
    localPatterns: PROJECTS.filter(({ picture }) => picture).map((project) => {
      const [pathname, search] = projectImage(project).split("?");
      return { pathname, search: `?${search}` };
    }),
  },
  async headers() {
    return [
      { source: "/(.*)", headers: securityHeaders },
      {
        source: "/projects/:file",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=604800, stale-while-revalidate=2592000",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
