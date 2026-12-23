import { busiestDay } from "@/lib/github/stats";
import type { ContributionDay } from "@/lib/github/types";

/** A day worth pointing at on the way past (components/skyline/skyline.tsx). */
export type Flag = { date: string; text: string; peak?: true };

/** First commits, from each repository's own history. */
const FIRSTS: Flag[] = [
  { date: "2026-01-07", text: "aiwizard begins" },
  { date: "2026-04-04", text: "Mars Rally begins" },
  { date: "2026-04-11", text: "Ilusalong24 begins" },
  { date: "2026-08-12", text: "buybitcoinsmart begins" },
];

/** The flags that stand in the year being shown: beginnings, and its busiest day. */
export function cityFlags(days: ContributionDay[]): Flag[] {
  const dates = new Set(days.map((d) => d.date));
  const peak = busiestDay(days);
  const flags = FIRSTS.filter((f) => dates.has(f.date) && f.date !== peak?.date);
  if (peak) flags.push({ date: peak.date, text: `${peak.count.toLocaleString("en-US")} in one day`, peak: true });
  return flags.sort((a, b) => a.date.localeCompare(b.date));
}
