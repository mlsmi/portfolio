/**
 * Renders two images:
 * - public/projects/aiangels-admin.webp from scripts/mock-admin-card.html
 *   (the page no longer uses it: components/admin-dial.tsx draws the admin)
 * - public/og.png from the hero of a running build, so the social card is
 *   the real city with the real numbers.
 *
 * Usage: npm run build && npm start, then in another step
 *   npx tsx scripts/render-mocks.ts [baseUrl] [og]
 * With "og" only the social card is rendered.
 */
import { execFileSync } from "node:child_process";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";

import { chromium } from "playwright-core";

const EXECUTABLE = "/opt/pw-browsers/chromium-1243/chrome-linux64/chrome";

const base = process.argv[2] ?? "http://localhost:3000";
const cardOnly = process.argv[3] === "og";

async function main() {
  const tmp = os.tmpdir();
  const browser = await chromium.launch({ executablePath: EXECUTABLE, args: ["--no-sandbox", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });

  // Admin card: 1600x1000 like every other project screenshot.
  if (!cardOnly) {
    const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
    await page.goto(pathToFileURL(path.resolve("scripts/mock-admin-card.html")).href);
    const png = path.join(tmp, "aiangels-admin.png");
    await page.screenshot({ path: png });
    await page.close();
    execFileSync("ffmpeg", ["-loglevel", "error", "-y", "-i", png, "-quality", "85", "public/projects/aiangels-admin.webp"]);
  }

  // OG card: 1200x630 PNG (scrapers prefer PNG). Name, role and city only:
  // buttons and small print mean nothing in a link preview.
  {
    const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 2 });
    await page.goto(base, { waitUntil: "load" });
    await page.addStyleTag({
      content: `
        header, .skip, .world-tip, .world-marks, .hero-caption, .hero-pitch, .hero-actions, .hero-proof { display: none !important; }
        .hero { --height: 630px !important; --base: 462px !important; --name: 276px !important; padding-bottom: 44px !important; }
        .hero-copy { display: block !important; }
        .hero-role { font-size: 42px !important; }
      `,
    });
    await page.waitForSelector('.world[data-live="full"]');
    await page.waitForTimeout(12000); // the city rises, slowly where WebGL runs in software
    // Drawn at twice the size, so the small windows come out crisp, and in
    // 256 colours of its own: link previews leave out a heavy image.
    const png = path.join(tmp, "og@2x.png");
    await page.screenshot({ path: png });
    execFileSync("ffmpeg", ["-loglevel", "error", "-y", "-i", png, "-vf", "scale=1200:630:flags=lanczos,split[a][b];[a]palettegen=stats_mode=full[p];[b][p]paletteuse=dither=sierra2_4a", "public/og.png"]);
    await page.close();
  }

  await browser.close();
  console.log("mocks rendered");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
