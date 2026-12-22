import { calendarCells, silhouettePath, weekCount } from "@/lib/github/calendar";
import type { ContributionDay } from "@/lib/github/types";

/** The GitHub year side on, one bar per week. Decorative. */
export function YearSilhouette({ days, className }: { days: ContributionDay[]; className?: string }) {
  const cells = calendarCells(days);
  if (cells.length === 0) return null;
  return (
    <svg aria-hidden viewBox={`0 0 ${weekCount(cells) - 0.2} 100`} preserveAspectRatio="none" className={className}>
      <path d={silhouettePath(cells)} fill="currentColor" />
    </svg>
  );
}
