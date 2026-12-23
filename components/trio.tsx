import type { ReactNode } from "react";

import { Details, Metrics, Story, Visit } from "@/components/project-parts";
import { Screen } from "@/components/screen";
import type { ShownProject } from "@/lib/live";

/**
 * The last stop: three directories side by side, each with the one thing
 * that makes it different. On a phone they are pages to swipe.
 */
export function Trio({ projects, drawings }: { projects: ShownProject[]; drawings: Record<string, ReactNode> }) {
  return (
    <section data-beat="stop" aria-labelledby="trio-heading" className="beat trio">
      <div data-pin className="pin trio-pin">
        <h3 id="trio-heading" className="trio-heading display beat-copy front">
          Three directories, three ways to stay honest
        </h3>
        <div className="trio-row">
          {projects.map((project) => (
            <article key={project.slug} id={project.slug} aria-labelledby={`${project.slug}-heading`} className="trio-item cascade front">
              <Screen project={project} share={0.3} />
              <header>
                <h4 id={`${project.slug}-heading`} className="display trio-name">
                  {project.name}
                </h4>
                <p className="trio-pitch">{project.pitch}</p>
              </header>
              <Metrics project={project} />
              <Story project={project} />
              <div className="trio-drawing">{drawings[project.slug]}</div>
              <div className="stop-actions">
                <Visit project={project} />
                <Details project={project} />
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
