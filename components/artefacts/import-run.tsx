import { Pick } from "@/components/pick";
import { IMPORT } from "@/lib/cases";
import type { Project } from "@/lib/projects";
import { squares } from "@/lib/squares";

/** 63 x 19 is exactly 1,197. */
const COLUMNS = 63;
const SQUARE = 0.76;
const ROWS = Math.ceil(IMPORT.found / COLUMNS);

/** Its squares column by column, so each outcome is a block with a clean edge. */
const PARTS = IMPORT.parts.map((part, p) => {
  const from = IMPORT.parts.slice(0, p).reduce((n, q) => n + q.count, 0);
  return { ...part, d: squares(from, part.count, ROWS) };
});

/**
 * One real import run of aiwizard: a square for every tool it found, by
 * what became of it. Pointing at an outcome singles its squares out. In the
 * 3D city they are tiles on the floor that sort themselves
 * (lib/skyline/import-field.ts), and each count stands under its own.
 * There is no room beside the tiles for the product's `story`, so there
 * it stands under the counts.
 */
export function ImportRun({ story = [] }: { story?: Project["story"] }) {
  return (
    <div className="artefact import">
      <p className="artefact-title">
        1,197&nbsp;tools found in one&nbsp;import&nbsp;run. <span className="artefact-aside">21&nbsp;October&nbsp;2026</span>
      </p>
      <svg viewBox={`0 0 ${COLUMNS - (1 - SQUARE)} ${ROWS - (1 - SQUARE)}`} aria-hidden className="import-squares">
        {PARTS.map((part) => (
          <pattern key={part.key} id={`import-${part.key}`} data-part={part.key} width="1" height="1" patternUnits="userSpaceOnUse">
            <rect width={SQUARE} height={SQUARE} />
          </pattern>
        ))}
        {PARTS.map((part) => (
          <path key={part.key} d={part.d} data-part={part.key} fill={`url(#import-${part.key})`} />
        ))}
      </svg>
      <dl data-world-dry>
        {PARTS.map((part, i) => (
          <div key={part.key} data-part={part.key} data-world-pick={`field:${i}`} data-world-under={`field:${part.key}`}>
            <dt>
              <Pick>
                <b>{part.label}</b> <span>{part.why}</span>
              </Pick>
            </dt>
            <dd className="display">{part.count}</dd>
          </div>
        ))}
      </dl>
      <dl className="import-story story">
        {story.map((row) => (
          <div key={row.label}>
            <dt>{row.label}</dt>
            <dd>{row.text}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
