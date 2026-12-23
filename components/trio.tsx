import type { ReactNode } from "react";

import { Details, Visit } from "@/components/project-parts";
import { Screen } from "@/components/screen";
import { TrioTabs } from "@/components/trio-tabs";
import type { ShownProject } from "@/lib/live";

/**
 * The last stop: three directories side by side, each with the one rule
 * that keeps it honest and the proof of it. On a phone they are pages to
 * swipe, under their names.
 */
export function Trio({ projects, from, drawings }: { projects: ShownProject[]; from: number; drawings: Record<string, ReactNode> }) {
  return (
    <section data-beat="stop" aria-labelledby="trio-heading" className="beat trio">
      <div data-pin className="pin trio-pin">
        <h3 id="trio-heading" className="trio-heading display herald front">
          Three directories, three ways to stay honest
        </h3>
        <TrioTabs names={projects.map((project) => project.name)} />
        <div data-row className="trio-row">
          {projects.map((project, i) => (
            <article
              key={project.slug}
              id={project.slug}
              data-world-spot={from + i}
              aria-labelledby={`${project.slug}-heading`}
              className="trio-item cascade front"
            >
              <Screen project={project} share={0.3} />
              <header>
                <h4 id={`${project.slug}-heading`} className="display trio-name">
                  {project.name}
                </h4>
                <p className="trio-figure">
                  <b className="display">{project.metrics[0].value}</b> {project.metrics[0].label}
                </p>
                <p className="trio-pitch">{project.pitch}</p>
              </header>
              <div className="trio-proof">
                <p>
                  <b>{project.story[0].label}.</b> {project.story[0].text}
                </p>
                {drawings[project.slug]}
              </div>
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
