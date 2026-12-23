import type { CSSProperties, ReactNode } from "react";

import { CalendarReader, type ProductDays } from "@/components/calendar-reader";
import {
  CALENDAR_HEIGHT,
  CELL,
  LEFT_GUTTER,
  PITCH,
  TOP_GUTTER,
  calendarCells,
  calendarHalves,
  levelPath,
  packDays,
  utcDate,
  weekCount,
} from "@/lib/github/calendar";
import type { ContributionDay } from "@/lib/github/types";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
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
 * keyboard. The 3D city lands on exactly these squares
 * (data-world-calendar, components/skyline/scenes.ts).
 */
export function ContributionHeatmap({ days, products, legend }: { days: ContributionDay[]; products: ProductDays[]; legend: ReactNode }) {
  if (days.length === 0) return null;

  const cells = calendarCells(days);
  const halves = calendarHalves(weekCount(cells));
  const total = days.reduce((n, d) => n + d.count, 0);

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
    </CalendarReader>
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
