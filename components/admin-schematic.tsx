import type { Project } from "@/lib/projects";

const W = 1600;
const H = 1000;
const PAD = 72;

type Row = { count: number; label: string; columns: number; cell: number; gap: number; fill: string; y: number };

/**
 * The admin dashboard is internal, so there is no screenshot to show.
 * Instead this draws its real size to count: one cell per page, per API
 * route and per cron pipeline, in the calendar's own cells and colours.
 * On phones the labels would be too small to read, and the metrics right
 * below say the same.
 */
export function AdminSchematic({ scale, name }: { scale: NonNullable<Project["scale"]>; name: string }) {
  const rows: Row[] = [
    { count: scale.routes, label: "API routes", columns: 53, cell: 19, gap: 5, fill: "var(--heat-1)", y: PAD },
    { count: scale.pages, label: "admin pages", columns: 23, cell: 45, gap: 10, fill: "var(--heat-2)", y: 372 },
    { count: scale.crons, label: "cron pipelines", columns: 16, cell: 69, gap: 10.4, fill: "var(--heat-4)", y: 690 },
  ];

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      role="img"
      aria-label={`${name}, drawn to count: ${rows.map((r) => `${r.count} ${r.label}`).join(", ")}`}
      className="block h-auto w-full bg-surface"
    >
      <defs>
        <linearGradient id="schematic-beam">
          <stop offset="0" stopColor="white" stopOpacity="0" />
          <stop offset="0.8" stopColor="white" stopOpacity="0.9" />
          <stop offset="1" stopColor="white" stopOpacity="0" />
        </linearGradient>
        <mask id="schematic-mask">
          <rect className="schematic-scan" width={W * 0.3} height={H} fill="url(#schematic-beam)" />
        </mask>
        {rows.map((row) => (
          <path
            key={row.label}
            id={`schematic-${row.columns}`}
            d={Array.from({ length: row.count }, (_, i) => {
              const pitch = row.cell + row.gap;
              const x = PAD + (i % row.columns) * pitch;
              const y = row.y + Math.floor(i / row.columns) * pitch;
              return `M${x.toFixed(1)} ${y}h${row.cell}v${row.cell}h-${row.cell}z`;
            }).join("")}
          />
        ))}
      </defs>
      {rows.map((row) => (
        <g key={row.label}>
          <use href={`#schematic-${row.columns}`} fill={row.fill} />
          <text x={W - PAD} y={row.y + 64} textAnchor="end" fontSize="92" className="display fill-ink">
            {row.count}
          </text>
          <text x={W - PAD} y={row.y + 104} textAnchor="end" fontSize="28" className="fill-muted max-md:hidden">
            {row.label}
          </text>
        </g>
      ))}
      <g mask="url(#schematic-mask)" fill="var(--accent)">
        {rows.map((row) => (
          <use key={row.label} href={`#schematic-${row.columns}`} />
        ))}
      </g>
      <text x={PAD} y={H - PAD - 44} fontSize="28" className="fill-muted max-md:hidden">
        Internal system, drawn to count: one cell each.
      </text>
    </svg>
  );
}
