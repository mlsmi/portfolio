import type { ReactNode } from "react";

import { Details, Metrics, Story, Visit, roleOf } from "@/components/project-parts";
import { Screen } from "@/components/screen";
import { Trailer } from "@/components/trailer";
import type { ShownProject } from "@/lib/live";

/**
 * How a product is staged: its picture on one large screen, or built out of
 * its own data (lib/skyline/pieces.ts). A tower over its screen with a
 * window for every companion, the wheel of an admin's parts, a floor of
 * tiles that sort themselves, or the model of a game's world.
 */
export type Look = "screen" | "tower" | "wheel" | "field" | "valley";

/**
 * One product, one stop on the camera's route: its screen stands in the
 * city exactly where the figure is, so this layout is also the shot
 * (components/skyline/scenes.ts). `children` is the drawing made from the
 * product's own data.
 */
export function Stop({ project, side, look, children }: { project: ShownProject; side: "left" | "right"; look: Look; children?: ReactNode }) {
  const built = look === "screen" ? undefined : look;
  // The tower's one button belongs to the picture, so it comes before the words.
  const drawing = children ? <div className="stop-artefact beat-copy front">{children}</div> : null;
  return (
    <section id={project.slug} data-beat="stop" data-side={side} data-look={look} aria-labelledby={`${project.slug}-heading`} className="beat stop">
      <article data-pin className="pin stop-pin">
        <div
          data-world-stage={built ? "" : undefined}
          data-world-piece={built}
          data-count={look === "tower" ? project.metrics[0].value.replace(/\D/g, "") : undefined}
          className="stop-screen"
        >
          <Screen project={project} share={look === "screen" ? 0.6 : 0.52} />
        </div>
        {look === "tower" ? drawing : null}
        <div data-world-dry="words" className="stop-copy beat-copy cascade front">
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
        {look === "tower" ? null : drawing}
      </article>
    </section>
  );
}
