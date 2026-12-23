import type { ContributionDay } from "@/lib/github/types";
import { type Vec3, aim, shot } from "@/lib/skyline/camera";
import { drawCity } from "@/lib/skyline/drawing";

const VIEW = { width: 1600, height: 900 };
/** The one plot with nothing on it, out in front of the busiest weeks. */
const PLOT: Vec3 = [13, 0, 25];

/** The city from the empty plot at its edge: what the 404 page stands in. */
export function EmptyPlot({ days }: { days: ContributionDay[] }) {
  const from = aim(shot(PLOT, { yaw: 9, pitch: 7, distance: 15, fov: 39 }), PLOT, { x: 0.57, y: 0.73 }, VIEW.width / VIEW.height);
  const { rows, floor, at } = drawCity(days, from, VIEW);
  const [x, , z] = PLOT;
  const square = (half: number) =>
    ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const)
      .map(([sx, sz]) => at([x + sx * half, 0, z + sz * half]))
      .map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`)
      .join(" ");
  const foot = at(PLOT);
  return (
    <svg aria-hidden viewBox={`0 0 ${VIEW.width} ${VIEW.height}`} preserveAspectRatio="xMidYMax slice" className="empty-plot">
      <defs>
        <linearGradient id="lost-front" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="150" y2="520">
          <stop offset="0" stopColor="#3f9db0" />
          <stop offset="0.6" stopColor="#123546" />
          <stop offset="1" stopColor="#0a1c28" />
        </linearGradient>
        <linearGradient id="lost-beam" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#67e0f4" stopOpacity="0" />
          <stop offset="1" stopColor="#d9f8ff" />
        </linearGradient>
        <pattern id="lost-windows" width="24" height="32" patternUnits="userSpaceOnUse">
          <path d="M2 3h2v3h-2zM8 3h2v3h-2zM20 3h2v3h-2zM14 11h2v3h-2zM2 19h2v3h-2zM20 19h2v3h-2zM8 27h2v3h-2zM14 27h2v3h-2zM20 11h2v3h-2z" fill="#a5ecf8" />
        </pattern>
      </defs>
      <path d={floor} className="lost-floor" />
      {rows.map((row, i) => (
        <g key={i}>
          <path d={row.sides} fill="#071019" />
          <path d={row.tops} fill="#6fd0e2" />
          <path d={row.fronts} fill="url(#lost-front)" />
          <path d={row.fronts} fill="url(#lost-windows)" opacity={0.3 + i * 0.05} />
        </g>
      ))}
      <polygon points={square(1.9)} className="lost-glow" />
      <polygon points={square(1)} className="lost-square" />
      <rect x={foot.x - 1.25} y={foot.y - 330} width="2.5" height="330" fill="url(#lost-beam)" />
    </svg>
  );
}
