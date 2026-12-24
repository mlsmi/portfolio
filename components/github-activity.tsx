import { NewTab } from "@/components/arrows";
import { ContributionHeatmap, HeatmapLegend } from "@/components/contribution-heatmap";
import { shortDate } from "@/lib/github/calendar";
import productDays from "@/lib/github/product-days.json";
import { busiestWeek, dailyAverage, longestStreak, togetherInAWeek } from "@/lib/github/stats";
import type { ActivityResult } from "@/lib/github/types";
import { SITE } from "@/lib/site-config";
import { numberWord } from "@/lib/words";

/**
 * Where the skyline lands: the calendar is the same year seen from above.
 * It sits straight on the page background, which the landed 3D cells are
 * coloured against (heatColors in components/skyline/renderer.ts), and the
 * whole section fits one screen, so the landing is never cut off.
 */
export function GithubActivity({ activity }: { activity: ActivityResult }) {
  const { data, source } = activity;
  const streak = longestStreak(data.days);
  const week = busiestWeek(data.days);
  const together = togetherInAWeek(productDays.products);
  const going = streak.end === data.days[data.days.length - 1]?.date;

  // The busiest day has its flag in the city, and the checks a section of their own: nothing here is said twice.
  const stats = [
    { value: String(Math.round(dailyAverage(data.days))), label: "a day, on average" },
    {
      value: String(streak.length),
      label: streak.start && streak.end ? `days in a row, ${shortDate(streak.start)} to ${going ? "today" : shortDate(streak.end)}` : "days in a row",
    },
    { value: week.count.toLocaleString("en-US"), label: week.end ? `in the busiest seven days, to ${shortDate(week.end)}` : "in the busiest seven days" },
    { value: String(together.products), label: `products worked on in one week, ${numberWord(together.weeks).toLowerCase()} times this year` },
  ];

  return (
    <section id="activity" data-beat="calendar" aria-labelledby="activity-heading" className="beat activity">
      <div data-pin className="pin activity-pin">
        <div className="wrap activity-body front">
          <div className="activity-head">
            <h2 id="activity-heading" className="display scene-title herald">
              Always shipping
            </h2>
            <p className="beat-copy">
              <span>{source === "fallback" ? "A saved copy of " : "Live from "}</span>
              <a href={SITE.githubUrl} target="_blank" rel="noopener noreferrer" className="link">
                github.com/{SITE.handle}
                <NewTab />
              </a>
              , private work included
            </p>
          </div>
          <ContributionHeatmap days={data.days} products={productDays.products} legend={<HeatmapLegend />} />
          <div className="activity-foot beat-copy">
            <p className="activity-total">
              <span className="display">{data.totalLastYear.toLocaleString("en-US")}</span>
              <span>
                contributions in the last year, my AI agents&rsquo; commits included. They write most of the code, I&nbsp;specify it and{" "}
                <a href="#method" className="link">
                  check&nbsp;it
                </a>
              </span>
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
