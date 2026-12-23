import "./globals.css";
import "./world.css";

import { Analytics } from "@vercel/analytics/next";
import { GeistSans } from "geist/font/sans";
import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";

import { SiteHeader } from "@/components/site-header";
import { MOTION_BOOT } from "@/lib/motion";
import { PROJECTS } from "@/lib/projects";
import { SITE, siteUrl } from "@/lib/site-config";

/** Archivo, subset to Latin at weight 800 with its width axis (OFL, app/fonts/OFL.txt). */
const archivo = localFont({
  src: "./fonts/archivo-display.woff2",
  variable: "--font-archivo",
  weight: "800",
  declarations: [{ prop: "font-stretch", value: "62% 125%" }],
  fallback: ["Arial Narrow", "sans-serif"],
  adjustFontFallback: false,
});

const TITLE = `${SITE.name} | ${SITE.role}`;

/** What the phone's menu lists. */
const STOPS = PROJECTS.map(({ slug, name, short, lead }) => ({ slug, name: short ?? name, lead: Boolean(lead) }));

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: TITLE,
  description: SITE.description,
  alternates: { canonical: "/" },
  openGraph: {
    title: TITLE,
    description: SITE.description,
    url: "/",
    siteName: SITE.name,
    type: "website",
    images: [{ url: "/og.png", width: 1200, height: 630, alt: TITLE }],
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: SITE.description,
    images: ["/og.png"],
  },
};

export const viewport: Viewport = {
  themeColor: "#05070d",
  colorScheme: "dark",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // The boot script may set data-motion before React arrives.
    <html lang="en" className={`${GeistSans.variable} ${archivo.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: MOTION_BOOT }} />
      </head>
      <body>
        <a href="#main" className="skip button button-solid">
          Skip to content
        </a>
        <SiteHeader stops={STOPS} />
        {children}
        <Analytics />
      </body>
    </html>
  );
}
