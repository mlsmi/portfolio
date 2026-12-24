import { getGitHubActivity } from "@/lib/github/fetch";
import { type Vec3, aim, shot } from "@/lib/skyline/camera";
import { drawCity } from "@/lib/skyline/drawing";

export const dynamic = "force-static";
export const revalidate = 86400;

const VIEW = { width: 1600, height: 900 };
/** The one plot with nothing on it, out in front of the busiest weeks. */
const PLOT: Vec3 = [13, 0, 25];

/**
 * The city from the empty plot at its edge: what the 404 page stands in.
 * A file of its own, because every page carries the 404 page along in its
 * data. The colours are those of app/globals.css, which a picture cannot
 * read.
 */
export async function GET() {
  const { data } = await getGitHubActivity();
  const from = aim(shot(PLOT, { yaw: 9, pitch: 7, distance: 15, fov: 39 }), PLOT, { x: 0.57, y: 0.73 }, VIEW.width / VIEW.height);
  const { rows, floor, at } = drawCity(data.days, from, VIEW);
  const [x, , z] = PLOT;
  const square = (half: number) =>
    ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const)
      .map(([sx, sz]) => at([x + sx * half, 0, z + sz * half]))
      .map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`)
      .join(" ");
  const foot = at(PLOT);
  const towers = rows.map(
    (row, i) =>
      `<path d="${row.sides}" fill="#071019"/><path d="${row.tops}" fill="#6fd0e2"/><defs><path id="r${i}" d="${row.fronts}"/></defs><use href="#r${i}" fill="url(#front)"/><use href="#r${i}" fill="url(#windows)" opacity="${(0.3 + i * 0.05).toFixed(2)}"/>`,
  );
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${VIEW.width} ${VIEW.height}">
<linearGradient id="front" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="150" y2="520"><stop offset="0" stop-color="#3f9db0"/><stop offset=".6" stop-color="#123546"/><stop offset="1" stop-color="#0a1c28"/></linearGradient>
<linearGradient id="beam" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#67e0f4" stop-opacity="0"/><stop offset="1" stop-color="#d9f8ff"/></linearGradient>
<pattern id="windows" width="24" height="32" patternUnits="userSpaceOnUse"><path d="M2 3h2v3h-2zM8 3h2v3h-2zM20 3h2v3h-2zM14 11h2v3h-2zM2 19h2v3h-2zM20 19h2v3h-2zM8 27h2v3h-2zM14 27h2v3h-2zM20 11h2v3h-2z" fill="#a5ecf8"/></pattern>
<filter id="blur" x="-1" y="-1" width="3" height="3"><feGaussianBlur stdDeviation="14"/></filter>
<path d="${floor}" fill="none" stroke="#67e0f4" stroke-opacity=".09"/>
${towers.join("\n")}
<polygon points="${square(1.9)}" fill="#67e0f4" opacity=".4" filter="url(#blur)"/>
<polygon points="${square(1)}" fill="#d9f8ff" fill-opacity=".9" stroke="#fff" stroke-width="2"/>
<rect x="${(foot.x - 1.25).toFixed(1)}" y="${(foot.y - 330).toFixed(1)}" width="2.5" height="330" fill="url(#beam)"/>
</svg>`;
  return new Response(svg, { headers: { "Content-Type": "image/svg+xml" } });
}
