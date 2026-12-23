import { FallingDrops } from "@/components/falling-drops";
import { HeroName } from "@/components/hero-name";
import { YearSilhouette } from "@/components/year-silhouette";
import type { ContributionData } from "@/lib/github/types";
import { PROJECTS } from "@/lib/projects";
import { SITE } from "@/lib/site-config";

/**
 * The name stands on the horizon behind the contribution skyline
 * (components/skyline/skyline.tsx draws the city in front of it and moves
 * it with the camera); the copy sits on the wet floor in front. The layers
 * are z-indexed one by one, so nothing here may open a stacking context
 * around the name (app/world.css .world).
 */
export function Hero({ data }: { data: ContributionData }) {
  const proof = [
    { value: String(PROJECTS.length), label: "products in production, six of them built solo" },
    { value: data.totalLastYear.toLocaleString("en-US"), label: "GitHub contributions in the last year" },
    { value: "130k+", label: "pages indexed by Google" },
    { value: "~4,000", label: "clicks from Google every day" },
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
            I ship full-stack products with agentic AI: consumer apps, admin platforms, LLM pipelines and 3D games. Then I get them found, on
            search engines and in LLMs.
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
            <div key={fact.label}>
              <dt>{fact.label}</dt>
              <dd className="display">{fact.value}</dd>
            </div>
          ))}
        </dl>
      </div>
      <p className="hero-caption front">
        The city is my last year on GitHub, one tower per day.{" "}
        <a href="#activity">
          <span className="if-flying">Scroll to fly through it</span>
          <span className="if-plain">See the year</span>
        </a>
      </p>
    </section>
  );
}
