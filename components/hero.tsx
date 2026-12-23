import { Fragment } from "react";

import { FallingDrops } from "@/components/falling-drops";
import { HeroName } from "@/components/hero-name";
import { YearSilhouette } from "@/components/year-silhouette";
import { CHECKS } from "@/lib/cases";
import type { ContributionData } from "@/lib/github/types";
import { PROJECTS } from "@/lib/projects";
import { SITE } from "@/lib/site-config";

/**
 * The name stands on the horizon behind the contribution skyline
 * (components/skyline/skyline.tsx draws the city in front of it and moves
 * it with the camera); the copy sits on the wet floor in front. The layers
 * are z-indexed one by one, so nothing here may open a stacking context
 * around the name (app/styles/scene.css .world).
 */
export function Hero({ data }: { data: ContributionData }) {
  const angels = (
    <a href="#aiangels" className="link">
      AI&nbsp;Angels
    </a>
  );
  // Two lines each; `brief` says the same where a phone's window is too low for the whole of it.
  const proof = [
    { value: String(PROJECTS.length), lines: ["products in production,", "six of them built solo"], brief: "products live, six built solo" },
    {
      value: CHECKS.reduce((n, check) => n + check.count, 0).toLocaleString("en-US"),
      lines: ["tests and checks", "guard those six"],
      brief: "tests and checks guard those six",
    },
    {
      value: data.totalLastYear.toLocaleString("en-US"),
      lines: ["GitHub contributions in a year,", "my agents’ included"],
      brief: "contributions a year, agents included",
    },
    {
      value: "~4,000",
      lines: [<Fragment key="on">clicks from Google a day on {angels},</Fragment>, <Fragment key="as">where I&nbsp;lead engineering</Fragment>],
      brief: <>Google clicks a day, {angels}</>,
    },
  ];

  return (
    <section id="top" data-beat="hero" className="hero">
      <YearSilhouette days={data.days} className="hero-silhouette" />
      <FallingDrops />
      <div className="hero-copy">
        <div className="hero-lead">
          <h1>
            <span data-world-name className="hero-name">
              <HeroName text={SITE.name} />
            </span>{" "}
            <span className="hero-role front">{SITE.role}</span>
          </h1>
          <p className="hero-pitch front">
            I&rsquo;m a software engineer who ships full-stack products with agentic AI: consumer apps, admin platforms, LLM pipelines and 3D
            games. Then I&nbsp;get them found on Google and in ChatGPT.
          </p>
        </div>
        <div className="hero-actions front">
          <a href="#contact" className="button button-solid button-large">
            Hire me
          </a>
          <a href="#work" className="button button-large">
            See the work
          </a>
        </div>
        <dl className="hero-proof front">
          {proof.map((fact) => (
            <div key={fact.value}>
              <dt>
                <span className="hero-label">
                  <span>{fact.lines[0]}</span> <span>{fact.lines[1]}</span>
                </span>
                <span className="hero-brief">{fact.brief}</span>
              </dt>
              <dd className="display">{fact.value}</dd>
            </div>
          ))}
        </dl>
      </div>
      <p data-world-dry className="hero-caption front">
        The city is my last year on GitHub, one tower per day.{" "}
        <a href="#activity" data-glide="true">
          <span className="if-flying">Scroll to fly through it</span>
          <span className="if-plain">See the year</span>
        </a>
      </p>
    </section>
  );
}
