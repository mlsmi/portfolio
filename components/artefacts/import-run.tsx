import { IMPORT } from "@/lib/cases";

/** 63 x 19 is exactly 1,197. */
const COLUMNS = 63;
const PITCH = 10;
const CELL = 7.6;
const ROWS = Math.ceil(IMPORT.found / COLUMNS);

/** Its squares column by column, so each outcome is a block with a clean edge. */
const PARTS = IMPORT.parts.map((part, p) => {
  const from = IMPORT.parts.slice(0, p).reduce((n, q) => n + q.count, 0);
  let d = "";
  for (let i = from; i < from + part.count; i++) d += `M${Math.floor(i / ROWS) * PITCH} ${(i % ROWS) * PITCH}h${CELL}v${CELL}h-${CELL}z`;
  return { ...part, d };
});

/**
 * One real import run of aiwizard: a square for every tool it found, by
 * what became of it. Pointing at an outcome singles its squares out. In the
 * 3D city they are tiles on the floor that sort themselves
 * (lib/skyline/import-field.ts), and each count stands under its own.
 */
export function ImportRun() {
  return (
    <div className="artefact import">
      <p className="artefact-title">One import run, 21&nbsp;October&nbsp;2026: 1,197&nbsp;tools&nbsp;found</p>
      <svg viewBox={`0 0 ${COLUMNS * PITCH - (PITCH - CELL)} ${ROWS * PITCH - (PITCH - CELL)}`} aria-hidden className="import-squares">
        {PARTS.map((part) => (
          <path key={part.key} d={part.d} data-part={part.key} />
        ))}
      </svg>
      <dl data-world-dry>
        {PARTS.map((part, i) => (
          <div key={part.key} data-part={part.key} data-world-pick={`field:${i}`} data-world-under={`field:${part.key}`}>
            <dt>
              <b>{part.label}</b> <span>{part.why}</span>
            </dt>
            <dd className="display">{part.count}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
