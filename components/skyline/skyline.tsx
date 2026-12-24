"use client";

import { useEffect, useRef, useState } from "react";

import type { Flag } from "@/lib/cases/flags";
import { type PackedDays, shortDate, unpackDays } from "@/lib/github/calendar";

import { surface } from "./surface";

/** Asked for by the visitor, or too low a window to stage anything in. */
const STILL = ["(prefers-reduced-motion: reduce)", "(max-height: 29.99rem)"];

/**
 * What draws the city is a file of its own. Only a browser that has WebGL2
 * fetches it, and at once, while the rest of the page is still coming to
 * life. The canvas that told is the first to be drawn on.
 */
let canvas = typeof window === "undefined" ? null : surface();
const engine = canvas && import("./engine");
// Should it not arrive, that is dealt with where it is used.
engine?.catch(() => {});

/** Words that hang on a place of a set piece (lib/skyline/pieces.ts has the places): a line, or figures and what they count. */
export type Mark = {
  at: string;
  text?: string;
  strong?: string;
  figures?: Array<[string, string]>;
  /** Only where there is room for it, or only its name where there is not. */
  wide?: true | "text";
};

/**
 * The city the whole page takes place in: one tower per day of the GitHub
 * calendar, the eight products as lit screens standing in it, and set
 * pieces built from their data (components/skyline/renderer.ts draws all of
 * it). One camera flies through with the scroll; components/skyline/scenes.ts
 * plans its route from the layout:
 *
 *   the skyline with the hero name behind it, a ride through the year, the
 *   landing on the SVG calendar, take-off over all eight screens, a stop at
 *   each product, the gate of tests the commits have to pass, that gate from
 *   above, the tools that light up what they built, and the edge of the
 *   city, where tomorrow goes.
 *
 * This only ever enhances: names, copy, pictures and calendar are ordinary
 * server HTML found through data attributes in the surrounding .world.
 * Scrolling is native, nothing is hijacked. While WebGL runs, data-live on
 * .world hides the pictures the city shows instead. Without WebGL2, or on a
 * machine too slow for it, data-flat collapses the page to plain sections;
 * with reduced motion, or in a very low window, the city is one still frame
 * behind the hero.
 */
export function Skyline({ days: packed, flags, names, marks }: { days: PackedDays; flags: Flag[]; names: string[]; marks: Mark[] }) {
  const view = useRef<HTMLDivElement>(null);
  // Counts how often the answer to STILL has changed: each time, start over.
  const [turn, setTurn] = useState(0);
  // When the browser last gave its graphics back (onLost in components/skyline/engine.ts).
  const restored = useRef(-Infinity);

  useEffect(() => {
    const stage = view.current;
    const world = stage?.closest<HTMLElement>(".world");
    const days = unpackDays(packed);
    // Once plain, it stays that way.
    if (!stage || !world || days.length === 0 || world.dataset.flat === "true") return;

    let over = false;
    let end: (() => void) | undefined;
    const plain = (why: unknown) => {
      console.info("[skyline] staying with the plain page:", why instanceof Error ? why.message : why);
      world.dataset.flat = "true";
    };
    const queries = STILL.map((query) => window.matchMedia(query));
    const restart = () => setTurn((n) => n + 1);
    queries.forEach((query) => query.addEventListener("change", restart));
    if (!engine) plain("no WebGL2");
    engine
      ?.then(({ fly }) => {
        if (over) return;
        const on = canvas ?? surface();
        canvas = null;
        if (!on) throw new Error("no WebGL2");
        const again = () => {
          restored.current = performance.now();
          restart();
        };
        end = fly(on, { world, stage, days, still: queries.some((query) => query.matches), again, restored: restored.current });
      })
      .catch(plain);

    return () => {
      over = true;
      queries.forEach((query) => query.removeEventListener("change", restart));
      end?.();
    };
  }, [packed, turn]);

  return (
    <>
      <p data-world-said role="status" className="sr-only" />
      <div ref={view} aria-hidden className="world-view">
        {flags.map((flag) => (
          <div key={flag.date} data-world-flag={flag.date} data-peak={flag.peak} className="world-flag">
            <p>
              <b>{shortDate(flag.date)}</b>
              {flag.text}
            </p>
          </div>
        ))}
        <p data-world-caption className="world-caption">
          <b className="display" /> <span />
        </p>
        <div data-world-marks className="world-marks">
          {marks.map((mark) => (
            <div key={mark.at} data-world-mark={mark.at} data-wide={mark.wide} className="world-mark">
              <p>
                {mark.strong ? <b>{mark.strong}</b> : null}
                {mark.text ? <span data-says>{mark.text}</span> : null}
                {mark.figures?.map(([figure, what]) => (
                  <span key={what}>
                    <b className="display">{figure}</b> {what}
                  </span>
                ))}
              </p>
            </div>
          ))}
        </div>
        {names.map((name) => (
          <div key={name} data-world-label className="world-label">
            <p>{name}</p>
          </div>
        ))}
        <div data-world-tip className="world-tip" />
        {/* Over the products' strip: the words that have gone under it are not to be tapped. */}
        <div data-world-shield className="world-shield" />
      </div>
    </>
  );
}
