import { COUNTRIES, WORLD } from "@/lib/cases";
import { cellsOn } from "@/lib/skyline/globe";

export const dynamic = "force-static";

/** What a cell takes up of its room. */
const CELL = 0.8;

/**
 * The world in buybitcoinsmart's cells, every parallel as long as it is on
 * the globe: for the page without the city. The colours are those of
 * app/globals.css, which a picture cannot read.
 */
export function GET() {
  const rows = WORLD.rows.map((row, r) => ({ row, r })).filter(({ r }) => WORLD.top - r * WORLD.step > -58);
  const paths = { land: "", lit: "" };
  for (const { row, r } of rows) {
    let x = 90 - Math.floor(cellsOn(WORLD.top - r * WORLD.step, WORLD.step) / 2);
    for (let i = 0; i < row.length; i += 3) {
      x += row[i];
      paths[COUNTRIES[row[i + 2]]?.source ? "lit" : "land"] += `M${x} ${r}h${row[i + 1]}v1h-${row[i + 1]}z`;
      x += row[i + 1];
    }
  }
  const pattern = (id: string, fill: string) =>
    `<pattern id="${id}" width="1" height="1" patternUnits="userSpaceOnUse"><rect width="${CELL}" height="${CELL}" fill="${fill}"/></pattern>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 ${rows.length}">${pattern("a", "#2c3a4d")}${pattern("b", "#67e0f4")}<path d="${paths.land}" fill="url(#a)"/><path d="${paths.lit}" fill="url(#b)"/></svg>`;
  return new Response(svg, { headers: { "Content-Type": "image/svg+xml" } });
}
