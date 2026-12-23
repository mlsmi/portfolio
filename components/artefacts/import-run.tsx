import { IMPORT } from "@/lib/cases";

/** 63 x 19 is exactly 1,197. */
const COLUMNS = 63;
const PITCH = 10;
const CELL = 7.6;

/** One real import run of aiwizard: a square for every tool it found, by what became of it. */
export function ImportRun() {
  const rows = Math.ceil(IMPORT.found / COLUMNS);
  const paths = IMPORT.parts.map((part, p) => {
    const from = IMPORT.parts.slice(0, p).reduce((n, q) => n + q.count, 0);
    let d = "";
    for (let i = from; i < from + part.count; i++) {
      // Column by column, so each outcome is a block with a clean edge.
      d += `M${Math.floor(i / rows) * PITCH} ${(i % rows) * PITCH}h${CELL}v${CELL}h-${CELL}z`;
    }
    return { ...part, d };
  });
  return (
    <div className="artefact">
      <div className="artefact-head">
        <p className="artefact-title">One import run, 21 October 2026: 1,197 tools found</p>
      </div>
      <div className="import">
        <svg viewBox={`0 0 ${COLUMNS * PITCH - (PITCH - CELL)} ${rows * PITCH - (PITCH - CELL)}`} aria-hidden>
          {paths.map((part) => (
            <path key={part.key} d={part.d} data-part={part.key} />
          ))}
        </svg>
        <dl>
          {IMPORT.parts.map((part) => (
            <div key={part.key}>
              <dt>
                <i aria-hidden data-part={part.key} />
                <span>
                  <b>{part.label}</b> <span>{part.why}</span>
                </span>
              </dt>
              <dd>{part.count}</dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}
