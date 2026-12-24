import { calendarCells, silhouettePath, weekCount } from "@/lib/github/calendar";
import type { ContributionDay } from "@/lib/github/types";

/**
 * The GitHub year side on, one bar per week. Decorative, but where it
 * stands is the horizon the 3D city is aimed at.
 */
export function YearSilhouette({ days, className }: { days: ContributionDay[]; className?: string }) {
  const cells = calendarCells(days);
  if (cells.length === 0) return null;
  return (
    <svg aria-hidden data-world-horizon viewBox={`0 0 ${weekCount(cells) - 0.2} 100`} preserveAspectRatio="none" className={className}>
      <path d={silhouettePath(cells)} fill="currentColor" />
    </svg>
  );
}
