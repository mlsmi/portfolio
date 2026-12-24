import { DIAL, DIAL_RINGS, type Scale } from "@/lib/dial";

/** What the admin runs, as short names for the dial's index. */
const ADMIN_PARTS = [
  "Companion generator",
  "AI studio",
  "A/B experiments",
  "Pricing and credits",
  "Conversion",
  "Content",
  "Outreach",
  "Engagement",
  "SEO audit",
  "Analytics",
];

/** The pipelines that are drawn at work. */
const RUNNING = [1, 6, 11];

/**
 * The AI Angels admin at its real size, one block per API route, page and
 * cron pipeline. This is the still version; in the 3D city a wheel of the
 * same parts turns (wheelPiece in lib/skyline/pieces.ts).
 */
export function AdminDial({ scale }: { scale: Scale }) {
  const pitch = 78;
  const top = DIAL.y - ((ADMIN_PARTS.length - 1) * pitch) / 2 + 16;
  return (
    <svg
      viewBox={`0 0 ${DIAL.width} ${DIAL.height}`}
      role="img"
      aria-label={`The admin drawn to count: ${scale.routes} API routes, ${scale.pages} pages and ${scale.crons} cron pipelines, running ${ADMIN_PARTS.join(", ")}`}
      className="absolute inset-0 size-full bg-[#050912]"
    >
      {/* A ring is one dashed circle, a dash for each of them, from the top on. */}
      <g fill="none" stroke="var(--accent)" transform={`rotate(-90 ${DIAL.x} ${DIAL.y})`}>
        {DIAL_RINGS.map(({ key, inner, outer, fill, light }) => {
          const ring = { cx: DIAL.x, cy: DIAL.y, r: (inner + outer) / 2, strokeWidth: outer - inner, pathLength: scale[key] };
          return (
            <g key={key}>
              <circle {...ring} strokeDasharray={`${fill} ${(1 - fill).toFixed(2)}`} opacity={light} />
              {key === "crons"
                ? RUNNING.map((i) => <circle key={i} {...ring} strokeDasharray={`${fill} ${scale[key] - fill}`} strokeDashoffset={-i} />)
                : null}
            </g>
          );
        })}
      </g>
      {DIAL_RINGS.map((ring, i) => (
        <g key={ring.key}>
          <text x={DIAL.x - 22} y={DIAL.y - 66 + i * 84} textAnchor="end" className="dial-figure" fontSize="78" fill="var(--ink)">
            {scale[ring.key]}
          </text>
          <text x={DIAL.x - 4} y={DIAL.y - 70 + i * 84} fontSize="27" fill="var(--muted)" className="dial-label">
            {ring.label}
          </text>
        </g>
      ))}
      {ADMIN_PARTS.map((name, i) => (
        <g key={name}>
          <rect x="968" y={top + i * pitch - 25} width="16" height="14" fill="rgb(148 163 184 / 0.3)" />
          <text x="1024" y={top + i * pitch} className="dial-figure" fontSize="50" fill="#a9b6c8">
            {name}
          </text>
        </g>
      ))}
    </svg>
  );
}
