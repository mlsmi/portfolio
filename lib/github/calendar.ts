import type { ContributionDay } from "./types";

/**
 * Geometry of the contribution calendar, shared by the SVG heatmap
 * (components/contribution-heatmap.tsx) and the 3D skyline that lands on
 * it (lib/skyline/camera.ts), so the two can never drift apart.
 */
export const CELL = 11;
export const GAP = 3;
export const PITCH = CELL + GAP;
export const LEFT_GUTTER = 30;
export const TOP_GUTTER = 18;

const MONTHS_FULL = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

export type CalendarCell = ContributionDay & { week: number; row: number };

export function utcDate(iso: string): Date {
  return new Date(`${iso}T00:00:00Z`);
}

/** Weeks as columns, Sunday-first rows, like GitHub's own calendar. */
export function calendarCells(days: ContributionDay[]): CalendarCell[] {
  if (days.length === 0) return [];
  const firstDow = utcDate(days[0].date).getUTCDay();
  return days.map((day, i) => ({ ...day, week: Math.floor((firstDow + i) / 7), row: (firstDow + i) % 7 }));
}

export function weekCount(cells: CalendarCell[]): number {
  return cells.length === 0 ? 0 : cells[cells.length - 1].week + 1;
}

/** The SVG viewBox for a calendar of `weeks` columns. */
export function calendarSize(weeks: number): { width: number; height: number } {
  return { width: LEFT_GUTTER + weeks * PITCH - GAP, height: TOP_GUTTER + 7 * PITCH - GAP };
}

function ordinal(n: number): string {
  if (n % 100 >= 11 && n % 100 <= 13) return `${n}th`;
  return `${n}${{ 1: "st", 2: "nd", 3: "rd" }[n % 10] ?? "th"}`;
}

/** GitHub's tooltip wording: "396 contributions on October 18th." */
export function tipText(day: ContributionDay): string {
  const d = utcDate(day.date);
  const when = `${MONTHS_FULL[d.getUTCMonth()]} ${ordinal(d.getUTCDate())}`;
  if (day.count === 0) return `No contributions on ${when}.`;
  if (day.count === 1) return `1 contribution on ${when}.`;
  return `${day.count.toLocaleString("en-US")} contributions on ${when}.`;
}

/** "October 18" */
export function longDate(iso: string): string {
  const d = utcDate(iso);
  return `${MONTHS_FULL[d.getUTCMonth()]} ${d.getUTCDate()}`;
}

/**
 * The year seen side on, one bar per week (its busiest day), as a single
 * SVG path in a `weeks` x 100 box. It stands in for the 3D skyline without
 * JS or WebGL, and closes the page in the footer.
 */
export function silhouettePath(cells: CalendarCell[]): string {
  const weeks = weekCount(cells);
  const peaks = new Array<number>(weeks).fill(0);
  for (const cell of cells) peaks[cell.week] = Math.max(peaks[cell.week], cell.count);
  const top = Math.max(1, ...peaks);
  const bars = peaks.map((n, w) => {
    const h = Math.max(1, (n / top) * 100).toFixed(1);
    return `M${w} 100v-${h}h.8v${h}z`;
  });
  return bars.join("");
}
