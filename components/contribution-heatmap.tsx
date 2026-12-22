import { HeatmapTooltip } from "@/components/heatmap-tooltip";
import {
  CELL,
  LEFT_GUTTER,
  PITCH,
  TOP_GUTTER,
  calendarCells,
  calendarSize,
  tipText,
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

/**
 * GitHub-style calendar: weeks as columns, Sunday-first rows. Pure
 * server-rendered SVG; every cell carries its count as a tooltip, so the
 * color scale is never the only encoding. The 3D skyline lands on this
 * exact <svg> (data-world-calendar, components/skyline/skyline.tsx).
 */
export function ContributionHeatmap({ days }: { days: ContributionDay[] }) {
  if (days.length === 0) return null;

  const cells = calendarCells(days);
  const { width, height } = calendarSize(weekCount(cells));

  // One label where a month first appears, skipping crowded repeats and
  // anything that would overhang the right edge.
  const monthLabels: Array<{ week: number; label: string }> = [];
  let lastMonth = -1;
  for (const cell of cells) {
    const m = utcDate(cell.date).getUTCMonth();
    if (m !== lastMonth) {
      lastMonth = m;
      const prev = monthLabels[monthLabels.length - 1];
      const x = LEFT_GUTTER + cell.week * PITCH;
      if ((!prev || cell.week - prev.week >= 3) && x + 22 <= width) {
        monthLabels.push({ week: cell.week, label: MONTHS[m] });
      }
    }
  }

  return (
    <HeatmapTooltip>
      <div className="overflow-x-auto">
        <svg
          data-world-calendar
          viewBox={`0 0 ${width} ${height}`}
          width="100%"
          style={{ minWidth: width }}
          role="img"
          aria-label="Calendar of daily GitHub contributions over the last year"
          shapeRendering="crispEdges"
        >
          {monthLabels.map(({ week, label }) => (
            <text
              key={`${label}-${week}`}
              x={LEFT_GUTTER + week * PITCH}
              y={10}
              className="calendar-label fill-[var(--muted)] font-mono text-[9px]"
            >
              {label}
            </text>
          ))}
          {WEEKDAY_ROWS.map(({ row, label }) => (
            <text
              key={label}
              x={0}
              y={TOP_GUTTER + row * PITCH + CELL - 2}
              className="calendar-label fill-[var(--muted)] font-mono text-[9px]"
            >
              {label}
            </text>
          ))}
          <g className="calendar-cells">
            {cells.map((cell) => (
              <rect
                key={cell.date}
                x={LEFT_GUTTER + cell.week * PITCH}
                y={TOP_GUTTER + cell.row * PITCH}
                width={CELL}
                height={CELL}
                fill={`var(--heat-${cell.level})`}
                data-tip={tipText(cell)}
                className="hover:stroke-[var(--accent)]"
                strokeWidth={1}
              />
            ))}
          </g>
        </svg>
      </div>
    </HeatmapTooltip>
  );
}

export function HeatmapLegend() {
  return (
    <p className="flex items-center gap-1.5 font-mono text-xs text-muted">
      Less
      {[0, 1, 2, 3, 4].map((level) => (
        <span
          key={level}
          aria-hidden
          className="inline-block size-[11px]"
          style={{ background: `var(--heat-${level})` }}
        />
      ))}
      More
    </p>
  );
}
