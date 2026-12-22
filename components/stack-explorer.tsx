"use client";

import { useState } from "react";

type Entry = { slug: string; name: string; stack: string[] };

/**
 * Every technology on the project cards as one wall of type; picking a
 * product lights the ones it runs on. Buttons for people, not decoration:
 * they work by mouse, touch and keyboard alike, and the list itself is
 * complete without them.
 */
export function StackExplorer({ projects }: { projects: Entry[] }) {
  const [slug, setSlug] = useState(projects[0]?.slug);
  const current = projects.find((p) => p.slug === slug);
  const techs = [...new Set(projects.flatMap((p) => p.stack))];

  return (
    <div>
      <div role="group" aria-label="Pick a product to see what it runs on" className="flex flex-wrap gap-2">
        {projects.map((project) => (
          <button
            key={project.slug}
            type="button"
            aria-pressed={project.slug === slug}
            onClick={() => setSlug(project.slug)}
            className="cursor-pointer border border-line-strong px-4 py-2.5 text-sm text-muted transition-colors hover:border-accent hover:text-ink aria-pressed:border-accent aria-pressed:bg-accent aria-pressed:text-on-accent"
          >
            {project.name}
          </button>
        ))}
      </div>
      <ul className="display mt-10 flex flex-wrap gap-x-[0.42em] gap-y-[0.12em] text-[clamp(2.25rem,6.2vw,6rem)]">
        {techs.map((tech) => (
          <li key={tech} className="tech" data-on={current?.stack.includes(tech) ?? false}>
            {tech}
          </li>
        ))}
      </ul>
    </div>
  );
}
