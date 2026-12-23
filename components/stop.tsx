import type { ReactNode } from "react";

import { Details, Metrics, Story, Visit } from "@/components/project-parts";
import { Screen } from "@/components/screen";
import { Trailer } from "@/components/trailer";
import type { ShownProject } from "@/lib/live";

/**
 * One product, one stop on the camera's route: its screen stands in the
 * city exactly where the figure is, so this layout is also the shot
 * (components/skyline/scenes.ts). `children` is the drawing made from the
 * product's own data.
 */
export function Stop({ project, side, children }: { project: ShownProject; side: "left" | "right"; children: ReactNode }) {
  return (
    <section id={project.slug} data-beat="stop" data-side={side} aria-labelledby={`${project.slug}-heading`} className="beat stop">
      <article data-pin className="pin stop-pin">
        <div className="stop-screen">
          <Screen project={project} share={0.52} />
        </div>
        <div className="stop-copy beat-copy cascade front">
          <header>
            <h3 id={`${project.slug}-heading`} className="display">
              {project.name}
            </h3>
            <p className="stop-role">{project.role ?? "Built solo, end to end"}</p>
            <p className="stop-pitch">{project.pitch}</p>
          </header>
          <Metrics project={project} />
          <Story project={project} />
          <div className="stop-actions">
            <Visit project={project} />
            {project.youtubeId ? <Trailer youtubeId={project.youtubeId} name={project.name} /> : null}
            <Details project={project} />
          </div>
        </div>
        <div className="stop-artefact beat-copy front">{children}</div>
      </article>
    </section>
  );
}
