import { DIAL, DIAL_RINGS, type Scale, block, ringPath } from "@/lib/dial";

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
      {DIAL_RINGS.map((ring) =>
        ring.key === "crons" ? (
          <g key={ring.key} fill="var(--accent)">
            {Array.from({ length: scale.crons }, (_, i) => (
              <path key={i} d={block(i, scale.crons, ring.inner, ring.outer, ring.fill)} opacity={i % 5 === 1 ? 1 : 0.28} />
            ))}
          </g>
        ) : (
          <path key={ring.key} d={ringPath(scale[ring.key], ring.inner, ring.outer, ring.fill)} fill="var(--accent)" opacity={ring.key === "routes" ? 0.62 : 0.34} />
        ),
      )}
      {DIAL_RINGS.map((ring, i) => (
        <g key={ring.key}>
          <text x={DIAL.x - 22} y={DIAL.y - 66 + i * 84} textAnchor="end" className="dial-figure" fontSize="78" fill="var(--ink)">
            {scale[ring.key]}
          </text>
          <text x={DIAL.x - 4} y={DIAL.y - 70 + i * 84} fontSize="27" fill="var(--muted)">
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
