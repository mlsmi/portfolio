import type { ReactNode } from "react";

import { Details, Metrics, Visit, roleOf } from "@/components/project-parts";
import { Screen } from "@/components/screen";
import { TrioTabs } from "@/components/trio-tabs";
import type { ShownProject } from "@/lib/live";

/**
 * The last stop: three directories, each with the one rule that keeps it
 * honest and the proof of it. On a wide page they take turns while the
 * section holds, and the camera goes along from screen to screen; on a
 * phone they are pages to swipe; on a plain page they stand side by side
 * (app/styles/trio.css).
 */
export function Trio({ projects, from, drawings }: { projects: ShownProject[]; from: number; drawings: Record<string, ReactNode> }) {
  return (
    <section data-beat="stop" aria-labelledby="trio-heading" className="beat trio">
      <div data-pin className="pin trio-pin">
        <div className="trio-top">
          <h3 id="trio-heading" className="trio-heading display herald front">
            Three directories, three ways to stay honest
          </h3>
          <TrioTabs items={projects.map(({ slug, name }) => ({ slug, name }))} />
        </div>
        <div data-row className="trio-row">
          {projects.map((project, i) => (
            <article
              key={project.slug}
              id={project.slug}
              data-world-spot={from + i}
              aria-labelledby={`${project.slug}-heading`}
              className="trio-item cascade front"
            >
              <Screen project={project} share={0.55} />
              <div data-world-dry="words" className="trio-copy">
                <h4 id={`${project.slug}-heading`} className="display trio-name">
                  {project.name}
                </h4>
                <p className="stop-role">{roleOf(project)}</p>
                <p className="stop-pitch">{project.pitch}</p>
                <Metrics project={project} />
                <div className="stop-actions">
                  <Visit project={project} short />
                  <Details project={project} />
                </div>
              </div>
              <div className="trio-proof">
                <p>
                  <b>{project.story[0].label}.</b> {project.story[0].text}
                </p>
                {drawings[project.slug]}
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
