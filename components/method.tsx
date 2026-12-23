import type { CSSProperties } from "react";

import { CATCHES, CHECKS } from "@/lib/cases";
import { AI_TOOLS } from "@/lib/skills";

const TOTAL = CHECKS.reduce((n, c) => n + c.count, 0);
/** Squares are 0.72 of their pitch; the pattern leaves the rest. */
const CELL = 0.72;
/** Empty columns between two products. */
const GAP = 2;
const shade = (i: number) => [1, 0.74, 0.55, 0.42, 0.32, 0.24][i] ?? 0.24;

/** Each product's block of squares: whole columns, then what is left over. */
function blocks(rows: number): { width: number; paths: string[] } {
  let column = 0;
  const paths = CHECKS.map(({ count }) => {
    const full = Math.floor(count / rows);
    const rest = count % rows;
    const d = `M${column} 0h${full}v${rows}h-${full}z${rest ? `M${column + full} 0h1v${rest}h-1z` : ""}`;
    column += full + (rest ? 1 : 0) + GAP;
    return d;
  });
  return { width: column - GAP, paths };
}

/** One square per test. They come from a pattern, so 4,020 of them are six short paths. */
function Ribbon({ rows, id }: { rows: number; id: string }) {
  const { width, paths } = blocks(rows);
  return (
    <svg viewBox={`0 0 ${width - (1 - CELL)} ${rows - (1 - CELL)}`} aria-hidden className={`ribbon ribbon-${id}`}>
      <pattern id={`ribbon-${id}`} width="1" height="1" patternUnits="userSpaceOnUse">
        <rect width={CELL} height={CELL} fill="var(--accent)" />
      </pattern>
      {paths.map((d, i) => (
        <path key={d} d={d} fill={`url(#ribbon-${id})`} opacity={shade(i)} />
      ))}
    </svg>
  );
}

/** How the work is done: what agents got wrong, and what stood in the way. */
export function Method() {
  return (
    <section id="method" data-solid aria-labelledby="method-heading" className="solid method">
      <div className="wrap">
        <div className="method-head">
          <h2 id="method-heading" className="display">
            Agents write. <br />I decide what ships.
          </h2>
          <p>
            {AI_TOOLS.slice(0, 3).join(", ")} and {AI_TOOLS[3]} write most of the code in the city above. My part is the specification, the
            checks, and saying no. Four times that mattered.
          </p>
        </div>
      </div>
      <ol className="catches">
        {CATCHES.map((item) => (
          <li key={item.claim}>
            <p className="display catch-claim">
              <s>{item.claim}</s>
            </p>
            <p className="catch-by">
              Caught by <b>{item.caught}</b>
              <span>{item.product}</span>
            </p>
            <p className="catch-what">{item.what}</p>
          </li>
        ))}
      </ol>
      <div className="wrap checks">
        <p className="checks-total">
          <b className="display">{TOTAL.toLocaleString("en-US")}</b>
          <span>tests and checks guard the six products I built solo, one square each</span>
        </p>
        <div className="checks-ribbon">
          <Ribbon rows={20} id="wide" />
          <Ribbon rows={48} id="tall" />
        </div>
        <dl>
          {CHECKS.map((item, i) => (
            <div key={item.product} style={{ "--shade-of": shade(i) } as CSSProperties}>
              <dt>
                {item.product}
                <span>{item.what}</span>
              </dt>
              <dd className="display">{item.count.toLocaleString("en-US")}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
