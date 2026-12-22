/**
 * Renders two images:
 * - public/projects/aiangels-admin.webp from scripts/mock-admin-card.html
 *   (it lights the admin stage, whose picture is drawn by
 *   components/admin-schematic.tsx)
 * - public/og.png from the hero of a running build, so the social card is
 *   the real city with the real numbers.
 *
 * Usage: npm run build && npm start, then in another step
 *   npx tsx scripts/render-mocks.ts [baseUrl]
 */
import { execFileSync } from "node:child_process";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";

import { chromium } from "playwright-core";

const EXECUTABLE = "/opt/pw-browsers/chromium-1243/chrome-linux64/chrome";

const base = process.argv[2] ?? "http://localhost:3000";

async function main() {
  const tmp = os.tmpdir();
  const browser = await chromium.launch({ executablePath: EXECUTABLE, args: ["--no-sandbox", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });

  // Admin card: 1600x1000 like every other project screenshot.
  {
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
        header, .world-tip, .hero-copy > :last-child, .hero-copy p { display: none !important; }
        .hero { --base: 64%; min-height: 0; padding-bottom: 52px; }
        .hero-copy { display: block !important; }
        .hero .font-mono { font-size: 38px !important; }
      `,
    });
    await page.waitForSelector('.world[data-live="full"]');
    await page.waitForTimeout(6000); // the city rises and the role decrypts
    // Drawn at twice the size, so the small windows come out crisp.
    const png = path.join(tmp, "og@2x.png");
    await page.screenshot({ path: png });
    execFileSync("ffmpeg", ["-loglevel", "error", "-y", "-i", png, "-vf", "scale=1200:630:flags=lanczos", "public/og.png"]);
    await page.close();
  }

  await browser.close();
  console.log("mocks rendered");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
