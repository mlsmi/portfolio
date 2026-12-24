import type { CSSProperties } from "react";

import { Out } from "@/components/arrows";
import { Pick } from "@/components/pick";
import { CATCHES, CHECKS } from "@/lib/cases";
import { OPEN_TO_ANYONE } from "@/lib/facts";
import { SQUARE, field, shade } from "@/lib/skyline/gate";
import { AI_TOOLS } from "@/lib/skills";

const COUNTS = CHECKS.map((c) => c.count);
const TOTAL = COUNTS.reduce((n, c) => n + c, 0);
const inWords = (n: number) => n.toLocaleString("en-US");
/** Where the window is wide each count stands under its squares: they are as far apart as the names need. */
const WIDE = { rows: 34, rooms: CHECKS.map((c) => c.product.length + 4) };
const { columns, blocks } = field(COUNTS, WIDE.rows, WIDE.rooms);
const UNDER = {
  "--rooms": blocks.map(({ room }) => `minmax(0, ${room}fr)`).join(" "),
  "--between": `${(((blocks[1].column - blocks[0].room) / columns) * 100).toFixed(3)}%`,
} as CSSProperties;

/**
 * One square per test. They come from a pattern, so 4,796 of them are six
 * short paths: whole columns, then what is left over. With WebGL the gate
 * of components/skyline/ lands here instead, square on square.
 */
function Ribbon({ rows, rooms = [], id }: { rows: number; rooms?: number[]; id: string }) {
  const { columns, blocks } = field(COUNTS, rows, rooms);
  const gap = 1 - SQUARE;
  return (
    <svg
      viewBox={`0 0 ${columns - gap} ${rows - gap}`}
      data-world-gate={COUNTS.join(",")}
      data-rows={rows}
      data-rooms={rooms.join(",")}
      aria-hidden
      className={`ribbon ribbon-${id}`}
    >
      <pattern id={`ribbon-${id}`} width="1" height="1" patternUnits="userSpaceOnUse">
        <rect width={SQUARE} height={SQUARE} fill="var(--accent)" />
      </pattern>
      {blocks.map(({ column, count }, i) => {
        const full = Math.floor(count / rows);
        const rest = count % rows;
        const d = `M${column} 0h${full}v${rows}h-${full}z${rest ? `M${column + full} 0h1v${rest}h-1z` : ""}`;
        return <path key={column} d={d} fill={`url(#ribbon-${id})`} opacity={shade(i)} />;
      })}
    </svg>
  );
}

/**
 * How the work is done. Commits rain on the city and have to pass a plane
 * of light, one square per test (lib/skyline/gate.ts). It stops four, and
 * under each stands what an agent claimed and who found out. Then the same
 * plane from above, counted, and what anyone can look into from outside.
 */
export function Method() {
  return (
    <>
      <section id="method" data-beat="gate" aria-labelledby="method-heading" className="beat gate">
        <div data-pin className="pin gate-pin">
          <div className="wrap gate-head beat-copy cascade">
            <h2 id="method-heading" className="display herald">
              Agents write. <br />I decide what ships.
            </h2>
            <p data-world-dry>
              {AI_TOOLS.slice(0, 3).join(", ")} and {AI_TOOLS[3]} write most of the code in the city above. My part is the specification,
              the checks, and saying no. Four times that mattered.
            </p>
          </div>
          <div aria-hidden className="gate-view">
            <div data-world-stage className="gate-stage" />
            <div className="gate-stops">
              {CATCHES.map((item) => (
                <span key={item.claim} data-world-stop={CHECKS.findIndex((check) => check.product === item.product)}>
                  <i />
                </span>
              ))}
            </div>
          </div>
          <ol className="catches beat-copy">
            {CATCHES.map((item, i) => (
              <li
                key={item.claim}
                data-world-catch
                data-world-caption={`${item.product}|${inWords(CHECKS.find((check) => check.product === item.product)?.count ?? 0)} checks`}
              >
                <p className="catch-said">{item.said}</p>
                <p className="display catch-claim">
                  <Pick first={i === 0}>
                    <s>{item.claim}</s>
                  </Pick>
                </p>
                <p className="catch-by">
                  <span aria-hidden className="catch-wait">
                    Checking
                  </span>
                  <span className="catch-stop">
                    <b>Stopped</b> by {item.caught}
                  </span>
                </p>
                <p className="catch-what">{item.what}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>
      <section data-beat="checks" data-world-caption={`${inWords(TOTAL)}|One square for each check`} aria-labelledby="checks-heading" className="beat checks">
        <div data-pin className="pin checks-pin">
          <div className="wrap checks-body">
            <div className="checks-head">
              <h3 id="checks-heading" className="checks-total beat-copy cascade">
                <b className="display herald">{inWords(TOTAL)}</b>{" "}
                <span>tests and content rules guard the six products I&nbsp;built solo, one square each</span>
              </h3>
              <div className="checks-open beat-copy">
                <p>The products&rsquo; repositories are private. These are&nbsp;open:</p>
                <ul>
                  {OPEN_TO_ANYONE.map((item) => (
                    <li key={item.url}>
                      <a href={item.url} target="_blank" rel="noopener noreferrer">
                        {item.label}
                        <Out />
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
            <div className="checks-ribbon">
              <Ribbon {...WIDE} id="wide" />
              <Ribbon rows={48} id="tall" />
            </div>
            <dl style={UNDER} className="beat-copy">
              {CHECKS.map((item, i) => (
                <div key={item.product} data-world-block style={{ "--shade-of": shade(i) } as CSSProperties}>
                  <dt>
                    <Pick first={i === 0}>
                      {item.product} <span>{item.what}</span>
                    </Pick>
                  </dt>
                  <dd className="display">{inWords(item.count)}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </section>
    </>
  );
}
