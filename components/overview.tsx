import { Down, NewTab } from "@/components/arrows";
import { PHYSICS_URL } from "@/lib/facts";
import type { ShownProject } from "@/lib/live";
import { SITE } from "@/lib/site-config";
import { numberWord } from "@/lib/words";

/**
 * The whole city with every product lit in it, and the index: pointing at
 * a name singles its screen out in the city, and the other way round
 * (data-world-link, components/skyline/skyline.tsx).
 */
export function Overview({ projects }: { projects: ShownProject[] }) {
  const solo = projects.filter((p) => !p.role).length;
  return (
    <section id="work" data-beat="overview" aria-labelledby="work-heading" className="beat overview">
      <div data-pin className="pin overview-pin">
        <div className="wrap overview-body front">
          <div className="overview-head beat-copy cascade">
            <h2 id="work-heading" className="display scene-title herald">
              {numberWord(projects.length)} products, all in production.
            </h2>
            <p data-world-dry className="scene-text">
              {numberWord(solo)} of them I&nbsp;built solo, end to end. On AI Angels and its admin I&nbsp;lead a three-person team. The product
              repositories are private, but you can read{" "}
              <a href={SITE.sourceUrl} target="_blank" rel="noopener noreferrer" className="link">
                the code of this city
                <NewTab />
              </a>{" "}
              and{" "}
              <a href={PHYSICS_URL} target="_blank" rel="noopener noreferrer" className="link whitespace-nowrap">
                the physics of the game
                <NewTab />
              </a>
              .
            </p>
          </div>
          <div aria-hidden data-world-stage className="overview-stage" />
          <ol className="index beat-copy">
            {projects.map((project, i) => (
              <li key={project.slug}>
                <a href={`#${project.slug}`} data-world-link={i}>
                  <span className="display">{project.name}</span>
                  <span>{project.kind}</span>
                  <Down />
                </a>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
