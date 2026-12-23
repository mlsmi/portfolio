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

export const CALENDAR_HEIGHT = TOP_GUTTER + 7 * PITCH - GAP;

/**
 * The calendar comes in two halves, side by side on a wide screen and one
 * above the other on a phone (components/contribution-heatmap.tsx). The
 * first carries the weekday labels in its gutter, the second starts with
 * the gap between two weeks, so that end to end they are one calendar.
 */
export type Half = { first: number; weeks: number; gutter: number; width: number };

export function calendarHalves(weeks: number): [Half, Half] {
  const left = Math.ceil(weeks / 2);
  const right = weeks - left;
  return [
    { first: 0, weeks: left, gutter: LEFT_GUTTER, width: LEFT_GUTTER + left * PITCH - GAP },
    { first: left, weeks: right, gutter: GAP, width: GAP + right * PITCH - GAP },
  ];
}

/**
 * A year of days in about a kilobyte: what the client components get
 * instead of 370 objects.
 */
export type PackedDays = { from: string; counts: number[]; levels: string };

export function packDays(days: ContributionDay[]): PackedDays {
  return {
    from: days[0]?.date ?? "",
    counts: days.map((d) => d.count),
    levels: days.map((d) => d.level).join(""),
  };
}

export function unpackDays({ from, counts, levels }: PackedDays): ContributionDay[] {
  const start = from ? utcDate(from).getTime() : 0;
  return counts.map((count, i) => ({
    date: new Date(start + i * 86_400_000).toISOString().slice(0, 10),
    count,
    level: Number(levels[i] ?? 0) as ContributionDay["level"],
  }));
}

/** Every cell of one level as a single path, in its half's own viewBox. */
export function levelPath(cells: CalendarCell[], half: Half, level: number): string {
  let d = "";
  for (const cell of cells) {
    if (cell.level !== level || cell.week < half.first || cell.week >= half.first + half.weeks) continue;
    d += `M${half.gutter + (cell.week - half.first) * PITCH} ${TOP_GUTTER + cell.row * PITCH}h${CELL}v${CELL}h-${CELL}z`;
  }
  return d;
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

/** "Oct 18" */
export function shortDate(iso: string): string {
  const d = utcDate(iso);
  return `${MONTHS_FULL[d.getUTCMonth()].slice(0, 3)} ${d.getUTCDate()}`;
}

/**
 * What each product took per week, on the calendar's own columns, as a
 * level like a day's: quarters of all the weeks that took any.
 */
export function weekLevels(cells: CalendarCell[], products: Array<{ from: string; counts: number[] }>): Array<Map<number, number>> {
  const weekOf = new Map(cells.map((c) => [c.date, c.week]));
  const sums = products.map(({ from, counts }) => {
    const start = utcDate(from).getTime();
    const weeks = new Map<number, number>();
    counts.forEach((n, i) => {
      const week = weekOf.get(new Date(start + i * 86_400_000).toISOString().slice(0, 10));
      if (week !== undefined) weeks.set(week, (weeks.get(week) ?? 0) + n);
    });
    return weeks;
  });
  const busy = sums.flatMap((weeks) => [...weeks.values()].filter((n) => n > 0)).sort((a, b) => a - b);
  const quarter = (q: number) => busy[Math.floor((busy.length - 1) * q)] ?? 0;
  const [low, mid, high] = [quarter(0.25), quarter(0.5), quarter(0.75)];
  const level = (n: number) => (n === 0 ? 0 : n <= low ? 1 : n <= mid ? 2 : n <= high ? 3 : 4);
  return sums.map((weeks) => new Map([...weeks].map(([week, n]) => [week, level(n)])));
}

/** "October 18" */
export function longDate(iso: string): string {
  const d = utcDate(iso);
  return `${MONTHS_FULL[d.getUTCMonth()]} ${d.getUTCDate()}`;
}

/** "April 2026", from "2026-04" */
export function monthYear(iso: string): string {
  const [year, month] = iso.split("-");
  return `${MONTHS_FULL[Number(month) - 1]} ${year}`;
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
