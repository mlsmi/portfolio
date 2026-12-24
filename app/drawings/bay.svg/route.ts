import { MAP, levelLight } from "@/lib/cases";

export const dynamic = "force-static";

/**
 * Alien Goats' world laid flat, for the page without the city: 24 regions
 * as boxes on a 128 x 128 grid, brighter where the enemies are stronger.
 * The colours are those of app/globals.css, which a picture cannot read.
 */
export function GET() {
  const box = ([x0, y0, x1, y1]: readonly number[], look: string) =>
    `<rect x="${x0}" y="${y0}" width="${x1 - x0 + 1}" height="${y1 - y0 + 1}" ${look}/>`;
  const ground = 'fill="#070b14"';
  // Regions overlap and the first match wins, so the first is drawn last.
  const regions = [...MAP.regions].reverse().map((region) => {
    const [x0, y0, x1, y1, level] = region;
    return `${box(region, ground)}<rect x="${x0 + 0.4}" y="${y0 + 0.4}" width="${(x1 - x0 + 0.2).toFixed(1)}" height="${(y1 - y0 + 0.2).toFixed(1)}" fill="#67e0f4" opacity="${levelLight(level).toFixed(2)}"/>`;
  });
  const bosses = MAP.bosses.map(([x, y]) => `<rect x="${x - 1.5}" y="${y - 1.5}" width="4" height="4" fill="#e7edf6" stroke="#070b14"/>`);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${MAP.size} ${MAP.size}" shape-rendering="crispEdges"><rect width="${MAP.size}" height="${MAP.size}" fill="#94a3b8" fill-opacity=".1"/>${MAP.water.map((water) => box(water, ground)).join("")}${regions.join("")}${bosses.join("")}</svg>`;
  return new Response(svg, { headers: { "Content-Type": "image/svg+xml" } });
}
