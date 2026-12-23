import type { ReactNode } from "react";

import { Details, Metrics, Story, Visit, roleOf } from "@/components/project-parts";
import { Screen } from "@/components/screen";
import { Trailer } from "@/components/trailer";
import type { ShownProject } from "@/lib/live";

/**
 * How a product is staged. Its picture on a screen, large (`screen`) or as
 * a low band over its drawing (`band`); or built out of its own data, as
 * the wheel of the admin's parts or the model of a game's world, which has
 * the screen behind it (lib/skyline/pieces.ts).
 */
export type Look = "screen" | "band" | "wheel" | "valley";

/**
 * One product, one stop on the camera's route: its screen stands in the
 * city exactly where the figure is, so this layout is also the shot
 * (components/skyline/scenes.ts). `children` is the drawing made from the
 * product's own data.
 */
export function Stop({ project, side, look, children }: { project: ShownProject; side: "left" | "right"; look: Look; children?: ReactNode }) {
  const built = look === "wheel" || look === "valley" ? look : undefined;
  return (
    <section id={project.slug} data-beat="stop" data-side={side} data-look={look} aria-labelledby={`${project.slug}-heading`} className="beat stop">
      <article data-pin className="pin stop-pin">
        <div data-world-stage={built ? "" : undefined} data-world-piece={built} className="stop-screen">
          <Screen project={project} share={look === "screen" ? 0.6 : 0.52} />
        </div>
        <div className="stop-copy beat-copy cascade front">
          <h3 id={`${project.slug}-heading`} className="display herald">
            {project.name}
          </h3>
          <div>
            <p className="stop-role">{roleOf(project)}</p>
            <p className="stop-pitch">{project.pitch}</p>
          </div>
          <div className="stop-actions">
            <Visit project={project} />
            {project.youtubeId ? <Trailer youtubeId={project.youtubeId} name={project.name} /> : null}
            <Details project={project} />
          </div>
          <Metrics project={project} />
          <Story project={project} />
        </div>
        {children ? <div className="stop-artefact beat-copy front">{children}</div> : null}
      </article>
    </section>
  );
}
