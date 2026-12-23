import Image from "next/image";

import { ADMIN_PARTS, AdminDial } from "@/components/admin-dial";
import type { ShownProject } from "@/lib/live";
import { projectImage } from "@/lib/projects";

const FORMAT = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

/**
 * A product's picture as plain page content: no JS, no WebGL, reduced
 * motion. While the 3D city runs, the same picture stands in it as a lit
 * screen exactly where this figure is, and this one steps back
 * (data-world-screen, components/skyline/). A picture that shows counts
 * says how old they are.
 */
export function Screen({ project, share }: { project: ShownProject; share: number }) {
  const { slug, name, picture, scale } = project;
  if (scale || !picture) {
    return (
      <figure className="screen-figure">
        <div
          data-world-screen="dial"
          data-scale={scale ? `${scale.pages},${scale.routes},${scale.crons}` : undefined}
          data-names={ADMIN_PARTS.join("|")}
          className="screen"
        >
          {scale ? <AdminDial scale={scale} /> : null}
        </div>
      </figure>
    );
  }
  const [x, y, w] = picture.crop ?? [0, 0, 1];
  const pct = (n: number) => `${(n * 100).toFixed(3)}%`;
  return (
    <figure className="screen-figure">
      <div data-world-screen={slug} data-crop={picture.crop?.join(",")} className="screen">
        <Image
          src={projectImage(slug)}
          alt={`${name}, as it looked on ${FORMAT.format(new Date(picture.taken))}`}
          width={picture.width}
          height={picture.height}
          sizes={`(max-width: 1023px) ${Math.round(100 / w)}vw, ${Math.round((share * 100) / w)}vw`}
          style={{ width: pct(1 / w), left: pct(-x / w), transform: `translateY(${pct(-y)})` }}
        />
      </div>
      {picture.dated ? <figcaption className="screen-note">As of {FORMAT.format(new Date(picture.taken))}</figcaption> : null}
    </figure>
  );
}
