import { ramp } from "@/lib/skyline/route";

import type { Frame } from "./renderer";
import type { Plan } from "./scenes";

/** How softly the picture gives way to the page, in pixels. The words take four times as long to come out of the dark (COMPOSITE_FS). */
const SOFT = 10;

/** What shows in a set piece: something picked out in it, or something done to it. */
const SHOWS = "[data-world-pick], [data-world-acts]";

/** Whether words in a row are the ones that are being read, have been, or wait (data-lit). */
export const lighting = (i: number, on: number) => (i === on ? "on" : i < on ? "past" : "next");

/**
 * In an upright window the products share a strip of city along its top
 * (app/styles/strip.css), and their words pass under that. This keeps the
 * rest of the canvas open to them, has the words of one of them lit at a
 * time, the one whose picture it is, and opens on all of the window again
 * after the last.
 */
export function curtain(stage: HTMLElement) {
  const shield = stage.querySelector<HTMLElement>("[data-world-shield]");
  /** The scene whose words are lit. */
  let lit = -1;
  /** Whose set piece something was picked in or done to, and where the page was then. */
  let picked: { beat: Element | null; y: number } | null = null;

  return {
    /** What is pointed at, picked or pressed, with the page at `y`. */
    point(target: Element | null, y: number) {
      const pick = target?.closest(SHOWS);
      picked = pick ? { beat: pick.closest("[data-beat]"), y } : null;
    },

    /** What the camera goes by, with the page at `y`: something that was picked in a set piece, or done to it, turns it to that, before the words on it are all in. */
    reads({ steps, scenes }: Plan, y: number, height: number): number {
      if (picked && Math.abs(y - picked.y) > height * 0.25) picked = null;
      const step = picked && steps.find(({ from, until }) => y >= from && y < until);
      const turn = step?.turns.at(-1);
      if (!step || turn === undefined || scenes.find(({ enter }) => enter === step.from)?.el !== picked?.beat) return y;
      return Math.max(y, turn);
    },

    /** The part of the canvas that is left to the words, and where in the window the picture ends, if it does. */
    draw({ strip, scenes }: Plan, at: number, flight: number, height: number): { hole?: Frame["hole"]; foot?: number } {
      if (!strip) return {};
      const band = strip.el.getBoundingClientRect();
      const [first, past] = [scenes.findIndex((scene) => scene.strip), scenes.findLastIndex((scene) => scene.strip)];
      // Down to the foot of the window, behind the horizon, which goes down there too.
      const opens = at > past ? 1 : at === past ? ramp(flight, 0.3, 0.8) : 0;
      strip.el.dataset.past = String(at > past || (at === past && flight > 0.08));
      strip.el.dataset.on = String(at >= first || (at === first - 1 && flight > 0.2));
      const come = flight > 0.08 ? at + 1 : at;
      if (come !== lit) {
        lit = come;
        scenes.forEach((scene, i) => scene.strip && (scene.el.dataset.lit = lighting(i, come)));
      }
      if (shield) {
        const under = band.top < strip.foot && band.bottom > 0;
        shield.dataset.on = String(under || (at >= first && at <= past));
        shield.dataset.edge = String(under && opens === 0);
        shield.style.transform = `translateY(${Math.min(0, band.bottom - strip.foot).toFixed(1)}px)`;
      }
      if (band.top >= height || opens >= 1) return {};
      const top = Math.max(band.top, strip.foot + opens * (height - strip.foot));
      const soft = SOFT + opens * height * 0.12;
      // No words of the strip are left behind it by then: the last section's stand there, in the city.
      const solid = at === past ? 1 - ramp(flight, 0.18, 0.4) : 1;
      return { hole: { top, bottom: height + 2 * SOFT, soft, solid }, foot: opens > 0 ? undefined : top + SOFT / 2 };
    },
  };
}
