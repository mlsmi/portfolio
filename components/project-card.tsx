import Image from "next/image";

import { Metrics, Receipts, TechList, host } from "@/components/project-parts";
import type { ShownProject } from "@/lib/live";
import { projectImage } from "@/lib/projects";

/**
 * A project after the lead stages. The whole card is the hit area via a
 * stretched link on the name; crawlers and screen readers get the name as
 * anchor text. `data-glow` opts it into the pointer glow
 * (components/glow-field.tsx).
 */
export function ProjectCard({ project }: { project: ShownProject }) {
  return (
    <article data-glow className="reveal glow-panel group flex flex-col border border-line bg-surface">
      <span aria-hidden className="glow-bloom" />
      <div className="card-art overflow-hidden border-b border-line">
        <Image
          src={projectImage(project.slug)}
          alt={`Screenshot of ${project.name}`}
          width={1600}
          height={1000}
          sizes="(max-width: 768px) 100vw, 50vw"
          className="aspect-[16/10] w-full object-cover object-top"
        />
      </div>
      <div className="flex flex-1 flex-col p-5 sm:p-8">
        <h3 className="display text-[clamp(2.5rem,4.6vw,4.25rem)] text-ink transition-colors group-hover:text-accent">
          {project.url ? (
            <a href={project.url} target="_blank" rel="noopener noreferrer" className="card-link">
              {project.name}
            </a>
          ) : (
            project.name
          )}
        </h3>
        {project.url ? <p className="mt-2 font-mono text-xs text-muted">{host(project.url)}</p> : null}
        <p className="mt-4 max-w-[60ch] text-base leading-relaxed text-ink/85">{project.pitch}</p>
        <div className="mt-6">
          <Metrics project={project} />
        </div>
        <div className="mt-auto pt-8">
          <Receipts project={project} />
          <div className="mt-2">
            <TechList project={project} />
          </div>
        </div>
      </div>
    </article>
  );
}
