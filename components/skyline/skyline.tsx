"use client";

import { useEffect, useRef, useState } from "react";

import type { Flag } from "@/lib/cases/flags";
import { type PackedDays, calendarCells, shortDate, unpackDays, weekCount } from "@/lib/github/calendar";
import { motionPaused, onMotionChange, pace, watchVisitor, wound } from "@/lib/motion";
import { onPlot } from "@/lib/plot";
import { onReply } from "@/lib/reply";
import { onRunClock } from "@/lib/run-clock";
import { cellToWorld, clamp01, project, viewProjection } from "@/lib/skyline/camera";
import { dolly } from "@/lib/skyline/dolly";
import { castToHeight } from "@/lib/skyline/gate";
import { fresh, govern } from "@/lib/skyline/governor";
import { follow, locate, ramp, screenState, viewAt } from "@/lib/skyline/route";

import { curtain } from "./curtain";
import { gatekeeper } from "./gatekeeper";
import { operator } from "./operator";
import { pictures } from "./pictures";
import { pointing } from "./pointer";
import { BOARD_HIGH, DOTS, buildPieces } from "./props";
import { type Frame, SkylineRenderer } from "./renderer";
import { BOARD, type City, PIECES, PLACE, type Pieces, type Plan, isWide, plan } from "./scenes";
import { stagehand } from "./stagehand";
import { travelling } from "./travel";
import { words } from "./words";

const BUILD_SECONDS = 2.6;
/** Rendering gives way to smoothness past this many device pixels. */
const MAX_PIXELS = 3_600_000;
const MAX_PIXELS_TOUCH = 1_700_000;
/** Ambient motion alone runs near 30 frames a second, and once nobody has touched the page for a while slower still. */
const IDLE_FRAME = 1 / 34;
const RESTING_FRAME = 1 / 21;
const RESTING_AFTER = 10_000;
/** Asked for by the visitor, or too low a window to stage anything in. */
const STILL = ["(prefers-reduced-motion: reduce)", "(max-height: 29.99rem)"];
/** A screen that is singled out, and the others meanwhile: still legible, so they do not look broken. */
const CHOSEN = 1.15;
const OTHERS = 0.45;

/** Words that hang on a place of a set piece (lib/skyline/pieces.ts has the places): a line, or figures and what they count. */
export type Mark = {
  at: string;
  text?: string;
  strong?: string;
  figures?: Array<[string, string]>;
  /** Only where there is room for it. */
  wide?: true;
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

  useEffect(() => {
    const stage = view.current;
    const world = stage?.closest<HTMLElement>(".world");
    const days = unpackDays(packed);
    if (!stage || !world || days.length === 0) return;

    const cells = calendarCells(days);
    /** The ride starts on the first day with something on it. */
    const first = Math.max(0, cells.findIndex(({ count }) => count > 0));
    const weeks = weekCount(cells);
    const canvas = document.createElement("canvas");
    let renderer: SkylineRenderer;
    try {
      renderer = new SkylineRenderer(canvas, cells);
    } catch (error) {
      console.info("[skyline] staying with the plain page:", error instanceof Error ? error.message : error);
      world.dataset.flat = "true";
      return;
    }
    stage.prepend(canvas);

    const queries = STILL.map((query) => window.matchMedia(query));
    const still = queries.some((query) => query.matches);
    const touch = window.matchMedia("(pointer: coarse)").matches;
    // Between two sections scroll timelines hold the copy where it stands
    // (.pin in app/styles/scene.css). Without them it travels with the page,
    // and the picture that belongs to it goes along.
    const stays = CSS.supports("animation-timeline: view()");
    world.dataset.live = still ? "still" : "full";

    const peak = cells.reduce((best, cell, i) => (cell.count > cells[best].count ? i : best), 0);
    const { towers } = renderer;
    const { week, row } = cells[cells.length - 1];
    const city: City = { weeks, towers, peak: towers[peak], tomorrow: cellToWorld(row === 6 ? week + 1 : week, (row + 1) % 7, weeks) };
    const wall = world.querySelector<HTMLElement>("[data-world-only]");

    let width = 0;
    let height = 0;
    let governor = fresh();
    let route: Plan | null = null;
    let pieces: Pieces | null = null;
    let wide: boolean | null = null;
    let frame: Frame | null = null;
    let raf = 0;
    let last = 0;
    let clock = 0;
    let started = 0;
    let visible = false;
    /** Its shaders are built. */
    let ready = false;
    let idle = 0;
    /** When something last had to move. */
    let stirred = 0;
    /** The canvas is to change its size. It is empty after that, so only just before it is drawn on. */
    let due = false;
    /** Which of the board's texts the renderer has. */
    let shown = 0;

    const wake = () => {
      idle = 0;
      if (raf || !visible) return;
      last = 0;
      raf = requestAnimationFrame(draw);
    };

    const pics = pictures(world, renderer, wake);
    const keeper = gatekeeper(world);
    const crew = stagehand(world);
    const copy = words(world, stage, cells, { still, stays });
    const scrolled = () => -world.getBoundingClientRect().top;
    const track = dolly(still ? 0 : scrolled());
    const camera = operator(stays);
    const drape = curtain(stage);
    const look = () => (frame && route ? { pose: frame.pose, screens: frame.panels ?? [], route, towers, y: track.at, width, height } : null);
    const pointer = pointing(world, stage, cells, look, {
      wake,
      still,
      target: (el) => {
        keeper.point(el);
        crew.point(el);
        drape.point(el, scrolled());
      },
    });
    const shine = new Array<number>(pics.count).fill(1);

    const layout = () => {
      width = stage.clientWidth;
      height = stage.clientHeight;
      if (!width || !height) return;
      const most = touch ? MAX_PIXELS_TOUCH : MAX_PIXELS;
      const ratio = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(most / (width * height))) * governor.quality;
      renderer.resize(width, height, ratio);
      // One taller than the window scrolls through before it holds.
      for (const pin of world.querySelectorAll<HTMLElement>("[data-pin]")) {
        pin.style.setProperty("--over", `${still ? 0 : Math.max(0, pin.offsetHeight - height)}px`);
      }
      if (!pieces || wide !== isWide(world)) {
        wide = isWide(world);
        pieces = buildPieces(world, wide, towers);
        renderer.setPieces(PIECES.map((name) => pieces![name]));
      }
      route = plan(world, { width, height }, city, pieces);
      renderer.setGate(route.gate);
      renderer.setPanels(route.panels, pics.looks(wide));
      copy.measure(route);
    };

    const draw = (now: number) => {
      raf = 0;
      if (!route || !pieces) return;
      if (!ready) {
        try {
          ready = renderer.ready();
        } catch (error) {
          console.info("[skyline] staying with the plain page:", error instanceof Error ? error.message : error);
          return flatten();
        }
        if (!ready) {
          raf = requestAnimationFrame(draw);
          return;
        }
      }
      const gap = last ? Math.max(0, now - last) / 1000 : 0;
      const dt = last ? Math.min(0.1, gap) : 1 / 60;
      const paused = motionPaused();
      const read = scrolled();
      const goal = still ? 0 : follow(route.steps, drape.reads(route, read, height));
      const moving = Math.abs(goal - track.at) > 0.3 || camera.turns(pointer.state);
      if (moving || !stirred) stirred = now;
      // At rest only the ambient life moves: half the frames will do, or fewer.
      const enough = now - stirred > RESTING_AFTER ? RESTING_FRAME : IDLE_FRAME;
      if (!moving && started && now - started > BUILD_SECONDS * 1000 && last && dt < enough) {
        raf = requestAnimationFrame(draw);
        return;
      }
      last = now;
      if (governor.asking > 0) {
        // Empty frames, to see how fast the display could go.
        const asked = gap ? govern(governor, gap, moving) : null;
        if (asked) governor = asked.next;
        if (!asked || asked.change === "ask") {
          raf = requestAnimationFrame(draw);
          return;
        }
        due = asked.change === "size";
      }
      if (due) {
        due = false;
        layout();
      }
      if (!started) started = now;
      // For what moves by itself, that is.
      const own = dt * pace();
      if (!paused) clock += own;
      const calm = still || paused;
      const age = calm ? Infinity : (now - started) / 1000;
      const ease = (rate: number) => (calm ? 1 : 1 - Math.exp(-dt * rate));
      // What scrolling adds to the clocks.
      const more = track.move(route, goal, read, { height, dt, calm });
      wound.seconds += Math.abs(more);

      const { scenes, panels } = route;
      const place = locate(scenes, track.at);
      const { at, hold, flight } = place;
      const here = scenes[at];
      const next = scenes[at + 1];
      const lead = crew.lead(route, pieces, calm ? 0 : dt);
      const { pose, seen, land } = camera.aim(route, place, pointer.state, lead, { clock, dt, calm }, { width, height });
      const { hole, foot } = drape.draw(route, at, flight, height);
      const floor = foot ?? (flight < 0.5 ? here : next)?.floor?.getBoundingClientRect().top;
      // Words that scroll like any page are there all the way.
      const dry = [
        { scene: here, much: here.hung?.goes ? 1 : 1 - ramp(flight, 0, 0.3) },
        { scene: next, much: flight <= 0 ? 0 : ramp(flight, 0.5, 0.85) },
      ].flatMap(({ scene, much }) => (scene && much > 0 ? scene.dry.map(({ on, box }) => ({ box: { ...box, top: box.top + on.getBoundingClientRect().top }, much })) : []));
      const onCalendar = here.kind === "calendar" && flight === 0;
      // Judged on the real scroll position, so the swap back happens in
      // the frame the calendar starts to move.
      const landed = onCalendar && goal <= here.leave + 0.5 && track.at >= here.enter - 2;
      world.dataset.landed = String(landed);

      // ---- the screens and the set pieces ----
      const screens = screenState(panels.length, here.lit, next?.lit ?? here.lit, flight, next?.way.screens);
      if (here.goes >= 0) {
        const { on, off } = viewAt(hold, here.captions.length);
        const left = on > 0 ? 0 : 1 - ramp(off, 0.1, 0.5);
        screens.risen[here.goes] *= left;
        screens.power[here.goes] *= left;
      }
      const { product, spot } = pointer.state;
      const only = here.kind === "stack" || next?.kind === "stack" ? wall?.dataset.worldOnly : "";
      const single = here.kind === "overview" ? product : here.lit.has(spot) ? spot : -1;
      const chosen = only ? new Set(only.split(",").map(Number)) : single >= 0 ? new Set([single]) : null;
      shine.forEach((was, i) => {
        const want = !chosen ? 1 : chosen.has(i) ? CHOSEN : OTHERS;
        shine[i] = was + (want - was) * ease(9);
      });
      // Some stand elsewhere than in the row while their own section holds. Under the floor in between, they may change places.
      const standing = panels.map((panel, i) => (flight > 0 && next?.moved.get(i)) || here.moved.get(i) || panel);
      if (at >= 1 || flight > 0.6) pics.load();
      pics.show(screens.power, clock);
      const states = crew.update(route, pieces, { here, next, hold, flight, dt: own, wound: more, calm, lit: { ...screens, shine }, standing, wall: wall?.dataset ?? {}, globe: pointer.state.globe });
      const { board } = crew;
      if (board.version !== shown) {
        shown = board.version;
        renderer.showDots(board.was, board.now, DOTS.columns);
      }
      const posts = states.find((state) => state.piece === PLACE.board);
      const tint = here.tint + ((next?.tint ?? here.tint) - here.tint) * ramp(flight, 0.2, 0.85);

      // ---- the ride's day ----
      let today = -1;
      if (here.kind === "ride" && flight <= 0.25) today = Math.max(first, Math.round(clamp01(route.ride(hold)) * (cells.length - 1)));
      if (here.kind === "hero") copy.count(first);
      else if (here.kind === "ride" || onCalendar) copy.count(today >= 0 ? today : cells.length - 1);

      const gate = keeper.update(route, { scenes, at, flight, dt, read, still: calm });
      const [plotX, , plotZ] = route.stands[PLACE.plot];
      const ending = here.kind === "finale" ? 1 : next?.kind === "finale" ? flight : 0;
      const { day } = pointer.state;
      const vp = viewProjection(pose, width / height);
      // The words at the end stand on the horizon: the floor goes back to
      // where their feet are seen, level, whichever way the camera looks.
      let ground: Frame["floor"];
      if (route.sign && ending > 0) {
        const feet = castToHeight(pose, project(vp, route.sign.anchor, width, height), { width, height }, 0);
        const rim = project(vp, feet, width, height).w;
        ground = { more: 600 * ramp(ending, 0.05, 0.6), rim: rim > 0 ? rim : 1e4 };
      }
      frame = {
        pose,
        time: clock,
        build: calm ? 1 : clamp01(age / BUILD_SECONDS),
        land: landed ? 1 : land,
        hover: today >= 0 && day < 0 ? today : day,
        fold: route.fold,
        focus: seen.distance,
        power: screens.power,
        risen: screens.risen,
        shine,
        panels: standing,
        pieces: states,
        board: posts && {
          at: { x: posts.at[0], y: posts.at[1] + BOARD.foot, z: posts.at[2], turn: posts.at[3], w: BOARD.width, h: BOARD_HIGH },
          // Together with its posts, which the shader eases.
          up: 1 - (1 - clamp01(posts.grown[0] * 1.5)) ** 3,
          flip: board.turned,
          shine: posts.shine,
        },
        tint,
        // Two products' light at once is a muddy sky: less of it, then.
        air: here.tint === 1 || next?.tint === 1 ? 1 - 0.45 * Math.sin(Math.PI * ramp(flight, 0.08, 0.9)) : 1,
        gate,
        gather: { x: plotX, z: plotZ, much: ramp(ending, 0.1, 0.95) },
        floor: ground,
        dry,
        hole,
      };
      if (!landed) renderer.render(frame);

      // ---- the page's own parts of the picture ----
      keeper.hang(route.gate, gate, vp, width, height);
      const naming = here.kind === "overview" ? 1 - ramp(flight, 0, 0.2) : next?.kind === "overview" ? ramp(flight, 0.72, 1) : 0;
      const named = panels.map((_, i) => (!chosen ? naming : naming * (chosen.has(i) ? 1 : 0.3)));
      copy.hang(route, pieces, crew, towers, vp, { width, height }, { here, next, flight, hold, read, dt, age, seen, states, screens: standing, named, day, floor });

      if (gap && !still) {
        const { next: verdict, change } = govern(governor, gap, moving);
        governor = verdict;
        due = change === "size";
        if (change === "stop") {
          console.info("[skyline] too much for this machine: the plain page from here on");
          return flatten();
        }
      }
      const alive = (!paused && own > 0) || moving || (started > 0 && now - started < 400);
      idle = alive ? 0 : idle + 1;
      if (visible && !still && document.visibilityState === "visible" && idle < 3 && !(landed && !moving)) {
        raf = requestAnimationFrame(draw);
      }
    };

    /** Its memory goes at once, not when the page does. */
    let over = false;
    const release = () => {
      canvas.removeEventListener("webglcontextlost", onLost);
      if (!over) renderer.dispose();
      over = true;
    };
    const reset = () => {
      cancelAnimationFrame(raf);
      visible = false;
      delete world.dataset.live;
      delete world.dataset.landed;
      world.querySelectorAll<HTMLElement>("[data-pin]").forEach((pin) => pin.style.removeProperty("--over"));
      copy.reset();
      canvas.remove();
    };

    /** The plain page instead, with the visitor still at the section they were reading. */
    const flatten = () => {
      const sections = Array.from(world.querySelectorAll<HTMLElement>("[data-beat]"));
      const reading = sections.filter((el) => el.getBoundingClientRect().top < height * 0.5).at(-1);
      reset();
      release();
      world.dataset.flat = "true";
      if (reading && reading !== sections[0]) reading.scrollIntoView({ block: "start", behavior: "instant" });
    };
    const onLost = (event: Event) => {
      event.preventDefault();
      flatten();
    };

    layout();
    const restart = () => setTurn((n) => n + 1);
    queries.forEach((query) => query.addEventListener("change", restart));
    const relayout = () => {
      if (over) return;
      layout();
      if (!visible || !started) return wake();
      cancelAnimationFrame(raf);
      last = 0;
      draw(performance.now());
      // That was between two frames: the time to the next one tells nothing.
      last = 0;
    };
    const resize = new ResizeObserver(relayout);
    resize.observe(stage);
    resize.observe(world);
    const name = world.querySelector("[data-world-name]");
    if (name) resize.observe(name);
    const inView = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting && world.dataset.flat !== "true";
      wake();
    });
    inView.observe(stage);
    const offs = [watchVisitor(), onMotionChange(wake), onRunClock(wake), onReply(wake), onPlot(wake), travelling(world, still, () => ({ route, y: scrolled(), height }))];
    const onScroll = () => {
      pointer.scrolled();
      wake();
    };
    const onShown = () => {
      last = 0;
      wake();
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    document.addEventListener("visibilitychange", onShown);
    canvas.addEventListener("webglcontextlost", onLost);

    return () => {
      queries.forEach((query) => query.removeEventListener("change", restart));
      resize.disconnect();
      inView.disconnect();
      offs.forEach((off) => off());
      window.removeEventListener("scroll", onScroll);
      document.removeEventListener("visibilitychange", onShown);
      pics.dispose();
      pointer.dispose();
      reset();
      release();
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
