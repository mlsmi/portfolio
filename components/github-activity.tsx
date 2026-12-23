import { ContributionHeatmap, HeatmapLegend } from "@/components/contribution-heatmap";
import { CHECKS } from "@/lib/cases";
import { shortDate } from "@/lib/github/calendar";
import productDays from "@/lib/github/product-days.json";
import { busiestDay, dailyAverage, longestStreak } from "@/lib/github/stats";
import type { ActivityResult } from "@/lib/github/types";
import { SITE } from "@/lib/site-config";

const checks = CHECKS.reduce((n, c) => n + c.count, 0);

/**
 * Where the skyline lands: the calendar is the same year seen from above.
 * It sits straight on the page background, which the landed 3D cells are
 * coloured against (heatColors in components/skyline/renderer.ts), and the
 * whole section fits one screen, so the landing is never cut off.
 */
export function GithubActivity({ activity }: { activity: ActivityResult }) {
  const { data, source } = activity;
  const streak = longestStreak(data.days);
  const peak = busiestDay(data.days);

  const stats = [
    { value: String(Math.round(dailyAverage(data.days))), label: "a day, on average" },
    {
      value: String(streak.length),
      label: streak.start && streak.end ? `days in a row, ${shortDate(streak.start)} to ${shortDate(streak.end)}` : "days in a row",
    },
    { value: peak ? peak.count.toLocaleString("en-US") : "0", label: peak ? `on the busiest day, ${shortDate(peak.date)}` : "on the busiest day" },
    { value: checks.toLocaleString("en-US"), label: "tests and checks that keep the pace honest" },
  ];

  return (
    <section id="activity" data-beat="calendar" aria-labelledby="activity-heading" className="beat activity">
      <div data-pin className="pin activity-pin">
        <div className="wrap activity-body front">
          <div className="activity-head">
            <h2 id="activity-heading" className="display scene-title beat-copy">
              Always shipping
            </h2>
            <p className="calendar-label">
              <span>{source === "fallback" ? "A saved copy of " : "Live from "}</span>
              <a href={SITE.githubUrl} target="_blank" rel="noopener noreferrer" className="link">
                github.com/{SITE.handle}
              </a>
              , private work included
            </p>
          </div>
          <ContributionHeatmap days={data.days} products={productDays.products} legend={<HeatmapLegend />} />
          <div className="activity-foot calendar-label">
            <p className="activity-total">
              <span className="display">{data.totalLastYear.toLocaleString("en-US")}</span>
              <span>contributions in the last year, my AI agents&apos; commits included</span>
            </p>
            <dl className="activity-stats">
              {stats.map((stat) => (
                <div key={stat.label}>
                  <dt>{stat.label}</dt>
                  <dd className="display">{stat.value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </div>
    </section>
  );
}
