import Image from "next/image";
import type { CSSProperties } from "react";

import { AdminDial } from "@/components/admin-dial";
import { host } from "@/components/project-parts";
import type { ShownProject } from "@/lib/live";
import { type Crop, type Picture, projectImage, videoUrl } from "@/lib/projects";

const FORMAT = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

const DAY = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", timeZone: "UTC" });

/** For a picture that shows a count: what it was that day, and what it is now. Nothing while the two are the same. */
export const grown = ({ picture, metrics }: ShownProject) =>
  picture?.dated && picture.dated.split(" ")[0] !== metrics[0].value ? `${picture.dated} on ${DAY.format(new Date(picture.taken))}, ${metrics[0].value} now` : "";

/** Which part of a picture shows, and the shape a screen takes from it, for app/styles/screens.css. */
const part = (name: string, [x, y, w, h]: Crop, { width, height }: Picture) => ({
  [`--${name}-x`]: x,
  [`--${name}-y`]: y,
  [`--${name}-w`]: w,
  [`--${name}-ratio`]: (h * height) / (w * width),
});

/**
 * A product's picture as plain page content: no JS, no WebGL, reduced
 * motion. While the 3D city runs, the same picture stands in it as a lit
 * screen exactly where this figure is, and this one steps back
 * (data-world-screen, components/skyline/). An internal system has no
 * picture: it is drawn to count, and a wheel of its parts stands there
 * instead (lib/skyline/pieces.ts). A picture that shows an old count says
 * what it is now. All of a screen leads to the product, like the button that says
 * so in words, or plays the video of it.
 */
export function Screen({ project, share }: { project: ShownProject; share: number }) {
  const { slug, name, picture, scale, url, youtubeId } = project;
  if (scale || !picture) {
    return (
      <figure className="screen-figure">
        <div data-world-screen="wheel" data-scale={scale ? `${scale.pages},${scale.routes},${scale.crons}` : undefined} className="screen">
          {scale ? <AdminDial scale={scale} /> : null}
        </div>
        {scale ? (
          <figcaption className="screen-note screen-scale">
            {scale.routes} API routes, {scale.pages} admin pages and {scale.crons} cron pipelines
          </figcaption>
        ) : null}
      </figure>
    );
  }
  const { crop, tall, gain, glow } = picture;
  const style = { ...(crop && part("crop", crop, picture)), ...(tall && part("tall", tall, picture)), "--gain": gain } as CSSProperties;
  const [phone, wide] = [(tall ?? crop)?.[2] ?? 1, crop?.[2] ?? 1];
  return (
    <figure className="screen-figure" style={style}>
      <div data-world-screen={slug} data-crop={crop?.join(",")} data-tall={tall?.join(",")} data-gain={gain} data-glow={glow} className="screen">
        <Image
          src={projectImage(project)}
          alt={`${name}, as it looked on ${FORMAT.format(new Date(picture.taken))}`}
          width={picture.width}
          height={picture.height}
          sizes={`(max-width: 1023px) ${Math.round(100 / phone)}vw, ${Math.round((share * 100) / wide)}vw`}
        />
      </div>
      {youtubeId ? (
        <a href={videoUrl(youtubeId)} target="_blank" rel="noopener noreferrer" tabIndex={-1} aria-hidden data-plays className="screen-link">
          <span className="screen-plays">
            <svg viewBox="0 0 12 14">
              <path d="M0 0l12 7-12 7z" />
            </svg>
            Watch gameplay
          </span>
        </a>
      ) : url ? (
        <a href={url} target="_blank" rel="noopener noreferrer" tabIndex={-1} aria-hidden data-host={host(url)} className="screen-link">
          {grown(project) ? <span className="screen-date">{grown(project)}</span> : null}
        </a>
      ) : null}
      {grown(project) ? <figcaption className="screen-note">{grown(project)}</figcaption> : null}
    </figure>
  );
}
