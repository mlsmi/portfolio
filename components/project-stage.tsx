import Image from "next/image";
import type { CSSProperties } from "react";

import { AdminSchematic } from "@/components/admin-schematic";
import { CardDetails } from "@/components/card-details";
import { DemoVideo } from "@/components/demo-video";
import { Highlight, Metrics, Receipts, TechList, host, labelOf } from "@/components/project-parts";
import type { ShownProject } from "@/lib/live";
import { projectImage } from "@/lib/projects";

function Screen({ project }: { project: ShownProject }) {
  if (project.scale) return <AdminSchematic scale={project.scale} name={project.name} />;
  const image = projectImage(project.slug);
  if (project.youtubeId) return <DemoVideo youtubeId={project.youtubeId} poster={image} name={project.name} />;
  return (
    <Image
      src={image}
      alt={`Screenshot of ${project.name}`}
      width={project.imageSize?.width ?? 1600}
      height={project.imageSize?.height ?? 1000}
      sizes="(max-width: 1024px) 100vw, 60vw"
      className="aspect-[16/10] w-full object-cover object-top"
    />
  );
}

/**
 * A lead project with the screen to itself, lit by its own screenshot
 * (.stage-light, the same image tiny and blurred). `index` names the
 * stage's scroll timeline, so the one before it can recede as this one
 * covers it (app/globals.css .stage).
 */
export function ProjectStage({ project, index }: { project: ShownProject; index: number }) {
  const mirrored = index % 2 === 1;
  const style = {
    "--own": `--stage-${index + 1}`,
    "--next": `--stage-${index + 2}`,
    "--chars": project.name.length,
    "--light-x": mirrored ? "62%" : "38%",
  } as CSSProperties;

  return (
    <article data-stage className="stage" style={style}>
      <div aria-hidden className="stage-light">
        <Image src={projectImage(project.slug)} alt="" width={64} height={40} sizes="64px" />
      </div>
      <div className="stage-body wrap pt-16 pb-8 lg:pt-[5.25rem] lg:pb-5">
        <div className="[container-type:inline-size]">
          <h3 className="stage-name display text-ink">
            {project.url ? (
              <a href={project.url} target="_blank" rel="noopener noreferrer" className="transition-colors hover:text-accent">
                {project.name}
              </a>
            ) : (
              project.name
            )}
          </h3>
        </div>
        <div className="mt-6 grid gap-8 lg:mt-7 lg:grid-cols-12 lg:gap-12">
          <div className={`stage-tilt lg:col-span-8 ${mirrored ? "lg:order-2" : ""}`}>
            <div className="stage-screen">
              <Screen project={project} />
            </div>
          </div>
          <div className="flex flex-col lg:col-span-4">
            {project.role ? <p className="mb-3 text-sm text-accent">{project.role}</p> : null}
            <p className="text-lg leading-relaxed text-ink/90">{project.pitch}</p>
            <div className="mt-7">
              <Metrics project={project} large />
            </div>
            <div className="mt-8 lg:mt-auto lg:pt-6">
              {project.url ? (
                <a
                  href={project.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mb-6 inline-flex items-center gap-3 border border-line-strong bg-bg/50 px-5 py-3 text-sm font-medium text-ink transition-colors hover:border-accent hover:text-accent"
                >
                  Visit {host(project.url)}
                  <svg aria-hidden viewBox="0 0 12 12" className="size-3">
                    <path d="M2.5 9.5l7-7M4 2.5h5.5V8" fill="none" stroke="currentColor" strokeWidth="1.4" />
                  </svg>
                </a>
              ) : null}
              <Receipts project={project} />
              <div className="mt-2">
                <TechList project={project} />
              </div>
            </div>
          </div>
        </div>
        {project.highlights ? (
          <div className="mt-7">
            <CardDetails
              name={project.name}
              count={project.highlights.length}
              teaser={project.highlights.map(labelOf).filter((label) => label !== null)}
            >
              <ul className="grid gap-x-12 gap-y-4 pt-3 pb-8 text-[0.9375rem] leading-relaxed text-muted md:grid-cols-2">
                {project.highlights.map((item) => (
                  <li key={item} className="border-t border-line pt-4">
                    <Highlight text={item} />
                  </li>
                ))}
              </ul>
            </CardDetails>
          </div>
        ) : null}
      </div>
    </article>
  );
}
