import type { CSSProperties, ReactNode } from "react";

import { CalendarReader, type ProductDays } from "@/components/calendar-reader";
import {
  CALENDAR_HEIGHT,
  CELL,
  GAP,
  type Half,
  LEFT_GUTTER,
  PITCH,
  TOP_GUTTER,
  type CalendarCell,
  calendarCells,
  calendarHalves,
  levelPath,
  packDays,
  utcDate,
  weekCount,
} from "@/lib/github/calendar";
import type { ContributionDay } from "@/lib/github/types";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTH = new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
const WEEKDAY_ROWS: Array<{ row: number; label: string }> = [
  { row: 1, label: "Mon" },
  { row: 3, label: "Wed" },
  { row: 5, label: "Fri" },
];
const LEVELS = [0, 1, 2, 3, 4];

/**
 * GitHub-style calendar: weeks as columns, Sunday-first rows, in two
 * halves that stand side by side, or one above the other on a phone, so
 * every day is on screen at any size. Server-rendered SVG, one path per
 * intensity; components/calendar-reader.tsx adds the counts by pointer and
 * keyboard, and a table by month says it to screen readers. The 3D city
 * lands on exactly these squares (data-world-calendar,
 * components/skyline/scenes.ts).
 */
export function ContributionHeatmap({ days, products, legend }: { days: ContributionDay[]; products: ProductDays[]; legend: ReactNode }) {
  if (days.length === 0) return null;

  const cells = calendarCells(days);
  const halves = calendarHalves(weekCount(cells));
  const total = days.reduce((n, d) => n + d.count, 0);

  const months = new Map<string, number>();
  for (const day of days) {
    const month = MONTH.format(utcDate(day.date));
    months.set(month, (months.get(month) ?? 0) + day.count);
  }

  // One label where a month first appears, skipping crowded repeats and
  // anything that would overhang its half's right edge.
  const labels = halves.map((half) => {
    const out: Array<{ x: number; label: string }> = [];
    let last = -1;
    let lastWeek = -9;
    for (const cell of cells) {
      if (cell.week < half.first || cell.week >= half.first + half.weeks) continue;
      const month = utcDate(cell.date).getUTCMonth();
      if (month === last) continue;
      const opens = last !== -1 || utcDate(cell.date).getUTCDate() <= 7;
      last = month;
      const x = half.gutter + (cell.week - half.first) * PITCH;
      if (opens && cell.week - lastWeek >= 3 && x + 20 <= half.width) {
        out.push({ x, label: MONTHS[month] });
        lastWeek = cell.week;
      }
    }
    return out;
  });

  return (
    <CalendarReader days={packDays(days)} products={products} legend={legend}>
      <CalendarGround cells={cells} halves={halves} />
      <div
        className="calendar"
        role="img"
        aria-label={`Calendar of daily GitHub contributions over the last year, ${total.toLocaleString("en-US")} in total`}
      >
        {halves.map((half, h) => (
          <svg
            key={half.first}
            data-world-calendar
            viewBox={`0 0 ${half.width} ${CALENDAR_HEIGHT}`}
            style={{ "--span": half.width, "--full": halves[0].width, "--inset": halves[0].gutter - half.gutter } as CSSProperties}
            shapeRendering="crispEdges"
          >
            {labels[h].map(({ x, label }) => (
              <text key={x} x={x} y={10} className="calendar-label">
                {label}
              </text>
            ))}
            {h === 0
              ? WEEKDAY_ROWS.map(({ row, label }) => (
                  <text key={label} x={LEFT_GUTTER - 6} y={TOP_GUTTER + row * PITCH + CELL - 2} textAnchor="end" className="calendar-label">
                    {label}
                  </text>
                ))
              : null}
            <g className="calendar-cells">
              {LEVELS.map((level) => (
                <path key={level} d={levelPath(cells, half, level)} fill={`var(--heat-${level})`} />
              ))}
            </g>
            <path data-calendar-lit className="calendar-lit" fill="var(--accent)" />
            <rect data-calendar-mark className="calendar-mark" width={CELL} height={CELL} visibility="hidden" />
          </svg>
        ))}
      </div>
      {/* Firefox would show the caption of a table that is hidden itself. */}
      <div className="sr-only">
        <table>
          <caption>Contributions by month</caption>
          <tbody>
            {[...months].map(([month, count]) => (
              <tr key={month}>
                <th scope="row">{month}</th>
                <td>{count.toLocaleString("en-US")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </CalendarReader>
  );
}

/** How far the streets run on past the calendar, in cells, before they are lost in the dark. */
const ROOM = { aside: 12, above: 5, below: 10 };

/**
 * What stays of the city's floor once it has landed: the streets between
 * the days, running on past them and down through the products' rows, and
 * the light the busiest days throw on it. Only where both halves stand
 * side by side.
 */
function CalendarGround({ cells, halves }: { cells: CalendarCell[]; halves: [Half, Half] }) {
  const weeks = weekCount(cells);
  const whole: Half = { first: 0, weeks, gutter: LEFT_GUTTER, width: halves[0].width + halves[1].width };
  const [left, top] = [LEFT_GUTTER - GAP / 2, TOP_GUTTER - GAP / 2];
  const [across, down] = [weeks * PITCH, 7 * PITCH];
  const box = { x: left - ROOM.aside * PITCH, width: across + 2 * ROOM.aside * PITCH };
  const all = { ...box, y: top - ROOM.above * PITCH, height: down + (ROOM.above + ROOM.below) * PITCH };
  const streets = { width: PITCH, height: PITCH, patternUnits: "userSpaceOnUse", x: left, y: top } as const;
  return (
    <svg aria-hidden className="calendar-ground calendar-label" viewBox={`0 0 ${whole.width} ${CALENDAR_HEIGHT}`}>
      <defs>
        <pattern id="streets-both" {...streets}>
          <path d={`M0 0H${PITCH}M0 0V${PITCH}`} />
        </pattern>
        <pattern id="streets-down" {...streets}>
          <path d={`M0 0V${PITCH}`} />
        </pattern>
        <filter id="spill" x="-30%" y="-150%" width="160%" height="400%">
          <feGaussianBlur stdDeviation={PITCH * 1.4} />
          <feComponentTransfer>
            <feFuncA type="linear" slope="2.4" />
          </feComponentTransfer>
        </filter>
        <filter id="soften" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation={PITCH * 2} />
        </filter>
        <mask id="near" maskUnits="userSpaceOnUse" {...all}>
          <rect x={left - 5 * PITCH} y={top - PITCH} width={across + 10 * PITCH} height={down + 6 * PITCH} fill="#fff" filter="url(#soften)" />
        </mask>
      </defs>
      <g filter="url(#spill)" className="calendar-spill">
        {[2, 3, 4].map((level) => (
          <path key={level} d={levelPath(cells, whole, level)} opacity={[0.12, 0.4, 1][level - 2]} />
        ))}
      </g>
      <g mask="url(#near)" className="calendar-streets">
        <rect {...box} y={all.y} height={down + ROOM.above * PITCH} fill="url(#streets-both)" />
        <rect {...box} y={top + down} height={ROOM.below * PITCH} fill="url(#streets-down)" />
      </g>
    </svg>
  );
}

export function HeatmapLegend() {
  return (
    <p className="legend">
      Less
      {LEVELS.map((level) => (
        <i key={level} aria-hidden style={{ background: `var(--heat-${level})` }} />
      ))}
      More
    </p>
  );
}
