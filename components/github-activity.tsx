import { ContributionHeatmap, HeatmapLegend } from "@/components/contribution-heatmap";
import { FlapValue } from "@/components/flap-value";
import { busiestDay, dailyAverage, longestStreak } from "@/lib/github/stats";
import type { ActivityResult } from "@/lib/github/types";
import { PROJECTS } from "@/lib/projects";
import { SITE } from "@/lib/site-config";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function shortDate(iso: string): string {
  const d = new Date(`${iso}T00:00:00Z`);
  return `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}`;
}

function Stat({ value, label, sub }: { value: string; label: string; sub?: string }) {
  return (
    <div className="border-t border-line-strong pt-4">
      <p className="display text-5xl text-ink sm:text-6xl">
        <FlapValue value={value} />
      </p>
      <p className="mt-3 max-w-[22ch] text-sm leading-snug text-muted">{label}</p>
      {sub ? <p className="mt-1 font-mono text-xs text-muted">{sub}</p> : null}
    </div>
  );
}

/**
 * Where the skyline lands: the calendar is the same year seen from above.
 * It sits straight on the page background, which the landed 3D cells are
 * coloured against (heatColors in components/skyline/renderer.ts).
 */
export function GithubActivity({ activity }: { activity: ActivityResult }) {
  const { data, source } = activity;
  const streak = longestStreak(data.days);
  const peak = busiestDay(data.days);
  const avg = dailyAverage(data.days);

  return (
    <section id="activity" aria-labelledby="activity-heading" className="pt-16 pb-28 sm:pt-24 sm:pb-40">
      <div className="wrap">
        <h2 id="activity-heading" className="world-copy display text-[clamp(3.5rem,9vw,8.5rem)] text-ink">
          Always shipping
        </h2>
        {/* No text selection, iOS callout or tap flash: a press on a cell
            should show its tooltip, not select text and open the magnifier. */}
        <div className="mt-10 select-none [-webkit-tap-highlight-color:transparent] [-webkit-touch-callout:none] sm:mt-14">
          <ContributionHeatmap days={data.days} />
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <p className="font-mono text-xs text-muted">
              {source === "fallback" ? "Cached snapshot of " : "Live from "}
              <a
                href={SITE.githubUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-ink underline decoration-line-strong underline-offset-4 transition-colors hover:text-accent"
              >
                github.com/{SITE.handle}
              </a>
              , private contributions included
            </p>
            <HeatmapLegend />
          </div>
        </div>
        <div className="mt-16 grid gap-x-10 gap-y-12 sm:mt-20 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-6">
            <p className="display text-[clamp(6rem,19vw,16.5rem)] leading-[0.8] text-accent">
              <FlapValue value={data.totalLastYear.toLocaleString("en-US")} />
            </p>
            <p className="mt-5 text-lg text-muted">contributions in the last year</p>
          </div>
          <div className="grid grid-cols-2 gap-x-6 gap-y-10 lg:col-span-6">
            <Stat value={String(Math.round(avg))} label="contributions per day, on average" />
            <Stat
              value={`${streak.length}`}
              label="days, longest shipping streak"
              sub={streak.start && streak.end ? `${shortDate(streak.start)} to ${shortDate(streak.end)}` : undefined}
            />
            <Stat
              value={peak ? peak.count.toLocaleString("en-US") : "0"}
              label="contributions on the busiest day"
              sub={peak ? shortDate(peak.date) : undefined}
            />
            <Stat value={String(PROJECTS.length)} label={`products in production, actively shipping since ${SITE.activeSince}`} />
          </div>
        </div>
      </div>
    </section>
  );
}
