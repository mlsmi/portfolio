import { DIAL, DIAL_RINGS, type Scale, block, ringPath } from "@/lib/dial";

/** A screen that is drawn, frame by frame, instead of photographed. */
export type Drawing = {
  width: number;
  height: number;
  draw: (ctx: CanvasRenderingContext2D, time: number) => void;
};

const TAU = Math.PI * 2;
const CYAN = "103, 224, 244";
const INK = "#e7edf6";
const MUTED = "#8a99ae";

/** A light running round the dial: a bright head with a long tail. */
function sweep(ctx: CanvasRenderingContext2D, angle: number, heads: number, base: number, reach: number) {
  const g = ctx.createConicGradient(angle, DIAL.x, DIAL.y);
  for (let k = 0; k < heads; k++) {
    const a = k / heads;
    const b = (k + 1) / heads;
    g.addColorStop(a, `rgba(${CYAN}, ${base})`);
    g.addColorStop(b - reach / heads, `rgba(${CYAN}, ${base})`);
    g.addColorStop(Math.min(1, b - 0.0005), `rgba(${CYAN}, 1)`);
  }
  return g;
}

/**
 * The admin's dial, running: requests sweep round the route ring, the page
 * ring turns against it, and every cron pipeline fires in its own rhythm.
 * Illustrative motion over real counts.
 */
function dial(el: HTMLElement): Drawing {
  const [pages, routes, crons] = (el.dataset.scale ?? "0,0,0").split(",").map(Number);
  const scale: Scale = { pages, routes, crons };
  const names = (el.dataset.names ?? "").split("|").filter(Boolean);
  const css = getComputedStyle(document.documentElement);
  const display = css.getPropertyValue("--font-archivo").trim() || "sans-serif";
  const sans = css.getPropertyValue("--font-geist-sans").trim() || "sans-serif";
  const [outer, middle, inner] = DIAL_RINGS;
  const routePath = new Path2D(ringPath(scale.routes, outer.inner, outer.outer, outer.fill));
  const pagePath = new Path2D(ringPath(scale.pages, middle.inner, middle.outer, middle.fill));
  const cronPaths = Array.from({ length: scale.crons }, (_, i) => new Path2D(block(i, scale.crons, inner.inner, inner.outer, inner.fill)));

  return {
    width: DIAL.width,
    height: DIAL.height,
    draw(ctx, time) {
      ctx.fillStyle = "#050912";
      ctx.fillRect(0, 0, DIAL.width, DIAL.height);
      const wash = ctx.createRadialGradient(DIAL.x, DIAL.y, 0, DIAL.x, DIAL.y, 640);
      wash.addColorStop(0, "rgba(20, 74, 96, 0.55)");
      wash.addColorStop(0.55, "rgba(9, 30, 44, 0.5)");
      wash.addColorStop(1, "rgba(5, 9, 18, 0)");
      ctx.fillStyle = wash;
      ctx.fillRect(0, 0, DIAL.width, DIAL.height);

      ctx.fillStyle = sweep(ctx, time * 0.55 - Math.PI / 2, 1, 0.26, 0.6);
      ctx.fill(routePath);
      ctx.fillStyle = sweep(ctx, 1.2 + time * 0.16, 3, 0.2, 0.45);
      ctx.fill(pagePath);

      cronPaths.forEach((path, i) => {
        // Every pipeline on a clock of its own.
        const rate = 0.16 + ((i * 7) % 5) * 0.035;
        const since = (((time * rate + i * 0.377) % 1) + 1) % 1;
        const hot = Math.exp(-since * 5.5);
        ctx.fillStyle = `rgba(${CYAN}, ${0.16 + hot * 0.84})`;
        ctx.fill(path);
        if (hot > 0.02) {
          const a = ((i + inner.fill / 2) / scale.crons) * TAU - Math.PI / 2;
          const from = inner.outer + 6;
          const to = from + (outer.outer + 26 - from) * Math.min(1, since * 7);
          ctx.strokeStyle = `rgba(214, 248, 255, ${hot * 0.9})`;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(DIAL.x + from * Math.cos(a), DIAL.y + from * Math.sin(a));
          ctx.lineTo(DIAL.x + to * Math.cos(a), DIAL.y + to * Math.sin(a));
          ctx.stroke();
        }
      });

      // The key to the rings, in the middle of them.
      ctx.textBaseline = "alphabetic";
      DIAL_RINGS.forEach((ring, i) => {
        const y = DIAL.y - 66 + i * 84;
        ctx.textAlign = "right";
        ctx.fillStyle = INK;
        ctx.font = `800 extra-condensed 78px ${display}`;
        ctx.fillText(String(scale[ring.key]), DIAL.x - 22, y);
        ctx.textAlign = "left";
        ctx.fillStyle = MUTED;
        ctx.font = `400 27px ${sans}`;
        ctx.fillText(ring.label, DIAL.x - 4, y - 4);
      });

      // What it runs, one after the other.
      const turn = Math.floor(time / 1.5) % Math.max(1, names.length);
      const pitch = Math.min(82, 780 / Math.max(1, names.length));
      const top = DIAL.y - ((names.length - 1) * pitch) / 2 + 16;
      ctx.textAlign = "left";
      names.forEach((name, i) => {
        const on = i === turn;
        const y = top + i * pitch;
        ctx.fillStyle = on ? `rgb(${CYAN})` : "rgba(148, 163, 184, 0.3)";
        ctx.fillRect(968, y - 25, on ? 34 : 16, 14);
        ctx.fillStyle = on ? "#ffffff" : "#a9b6c8";
        ctx.font = `800 extra-condensed 50px ${display}`;
        ctx.fillText(name, 1024, y);
      });
    },
  };
}

/** By the figure's data-world-screen. */
export const DRAWINGS: Record<string, (el: HTMLElement) => Drawing> = { dial };
