import type { ReactNode } from "react";

import { Details, Metrics, Story, Visit, roleOf } from "@/components/project-parts";
import { Screen } from "@/components/screen";
import { Trailer } from "@/components/trailer";
import type { ShownProject } from "@/lib/live";

/**
 * How a product is staged: its picture on one large screen, or built out of
 * its own data (lib/skyline/) with that beside it. A tower over its screen
 * with a window for every companion, the wheel of an admin's parts, a heap
 * of tiles that is sorted into stacks, the model of a game's world, a globe of
 * official sources, a review going round its drafts, or a board of dots
 * that bends the names of towns.
 */
export type Look = "screen" | "tower" | "wheel" | "stacks" | "valley" | "globe" | "rings" | "board";

/** What stands there, in a few words (data-world-caption in components/skyline/words.ts). */
const SHOWS: Record<Look, string> = {
  screen: "",
  tower: "A window for every companion",
  wheel: "One part for each of them",
  stacks: "One import run, sorted",
  valley: "The map it is played on",
  globe: "A light for every official source",
  rings: "A slab for every AI draft",
  board: "Town names in four languages",
};

/** Those that open on their own picture in a wide window, large, before the camera draws back to what the city has built of their data. */
const OPENS: ReadonlySet<Look> = new Set<Look>(["stacks", "globe", "rings", "board"]);

/** How much of the window's width its picture takes up, where that is not about half. */
const SHARE: Partial<Record<Look, number>> = { screen: 0.6, stacks: 0.6, globe: 0.6, rings: 0.6, board: 0.95 };

/**
 * One product, one stop on the camera's route: its screen stands in the
 * city exactly where the figure is, so this layout is also the shot
 * (components/skyline/scenes.ts). `children` is the drawing made from the
 * product's own data, `proof` a small one under its line. Along the strip
 * of an upright window the city turns from the screen to what is built of
 * that data as the first words on it come in (data-world-key); on a wide
 * one some of them hold for both, one after the other (data-acts). One of
 * them has its story told in full, as a problem, a decision and a result;
 * the others lead with a line of it.
 */
export function Stop({
  project,
  side,
  look,
  proof,
  children,
}: {
  project: ShownProject;
  side: "left" | "right";
  look: Look;
  proof?: ReactNode;
  children?: ReactNode;
}) {
  const built = look === "screen" ? undefined : look;
  return (
    <section
      id={project.slug}
      data-beat="stop"
      data-side={side}
      data-look={look}
      data-acts={OPENS.has(look) || undefined}
      data-world-caption={`${project.name}|${SHOWS[look]}`}
      aria-labelledby={`${project.slug}-heading`}
      className="beat stop"
    >
      <article data-pin className="pin stop-pin">
        {OPENS.has(look) ? <div aria-hidden data-world-near className="stop-near" /> : null}
        <div data-world-piece={built} data-count={look === "tower" ? project.metrics[0].value.replace(/\D/g, "") : undefined} className="stop-screen">
          {built ? <div aria-hidden data-world-stage className="stop-room" /> : null}
          <Screen project={project} share={SHARE[look] ?? 0.52} />
        </div>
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
          {project.lead ? (
            <div data-world-key className="stop-lead">
              <p className="display">{project.lead.says}</p>
              <p>{project.lead.then}</p>
              {proof}
            </div>
          ) : null}
          <Metrics project={project} />
          {look === "tower" ? <Story project={project} /> : null}
        </div>
        {children ? (
          <div data-world-key className="stop-artefact beat-copy front">
            {children}
          </div>
        ) : null}
      </article>
    </section>
  );
}
