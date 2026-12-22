"use client";

import { useEffect, useRef } from "react";

import { calendarCells, tipText, weekCount } from "@/lib/github/calendar";
import type { ContributionDay } from "@/lib/github/types";
import {
  type Shot,
  type Vec3,
  aim,
  calendarShot,
  clamp01,
  mixShot,
  pick,
  project,
  shot,
  smooth,
  toPose,
  viewProjection,
} from "@/lib/skyline/camera";

import { type Frame, SkylineRenderer } from "./renderer";

/** Where the hero name stands: behind the last row of towers. */
const NAME_Z = -14;
const BUILD_SECONDS = 2.6;
/** How far down the screen the calendar sits when the city touches down. */
const LANDING = 0.6;
/** Rendering gives way to smoothness past this many device pixels. */
const MAX_PIXELS = 3_600_000;

/**
 * The hero's city, driven by scroll: one tower per day of the GitHub
 * calendar (components/skyline/renderer.ts draws it).
 *
 *   0  the skyline, with the hero name standing behind it
 *   1  down among the towers of the busiest weeks
 *   2  straight above, flattened, every cell on its own <rect> of the SVG
 *      calendar, which then takes over
 *
 * This only ever enhances: the name, copy and calendar are ordinary server
 * HTML found through data attributes on the surrounding .world. Scrolling
 * is native, nothing is hijacked. Once WebGL runs, data-live on .world
 * hides the SVG silhouette and lets the name follow the camera. Without
 * WebGL2 data-flat gives the flight's scroll distance back; with reduced motion the city is one still frame
 * that scrolls away with the hero.
 */
export function Skyline({ days }: { days: ContributionDay[] }) {
  const view = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const stage = view.current;
    const world = stage?.closest<HTMLElement>(".world");
    if (!stage || !world || days.length === 0) return;

    const cells = calendarCells(days);
    const weeks = weekCount(cells);
    const canvas = document.createElement("canvas");
    let renderer: SkylineRenderer;
    try {
      renderer = new SkylineRenderer(canvas, cells);
    } catch (error) {
      console.info("[skyline] staying with the SVG silhouette:", error instanceof Error ? error.message : error);
      world.dataset.flat = "true";
      return;
    }
    stage.prepend(canvas);

    const name = world.querySelector<HTMLElement>("[data-world-name]");
    const flight = world.querySelector<HTMLElement>("[data-world-flight]");
    const statement = world.querySelector<HTMLElement>("[data-world-statement]");
    const calendar = world.querySelector<SVGSVGElement>("[data-world-calendar]");
    const scroller = calendar?.parentElement;
    const label = stage.querySelector<HTMLElement>("[data-world-peak]");
    const tip = stage.querySelector<HTMLElement>("[data-world-tip]");
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    world.dataset.live = still ? "still" : "full";

    const peak = cells.reduce((best, cell, i) => (cell.count > cells[best].count ? i : best), 0);
    const peakTower = renderer.towers[peak];

    let width = 0;
    let height = 0;
    let quality = 1;
    let hero = shot([0, 0, 0], { yaw: 0, pitch: 5, distance: 100, fov: 24 });
    let street = hero;
    let nameAt = { x: 0, y: 0, w: 1 };
    let flightTop = 0;
    let flightHeight = 0;
    const anchor: Vec3 = [0, 0, NAME_Z];

    const layout = () => {
      width = stage.clientWidth;
      height = stage.clientHeight;
      const ratio = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(MAX_PIXELS / (width * height))) * quality;
      renderer.resize(width, height, ratio);
      const aspect = width / height;
      const wide = aspect > 1;
      // Fit the whole year across a wide screen; a tall one frames the
      // most recent months, where the towers are, from far enough back
      // that the name stays readable above them.
      const span = weeks * 1.2727;
      const fov = wide ? 24 : 30;
      const shown = wide ? span : Math.min(span, 38);
      const distance = shown / 2 / (Math.tan((fov * Math.PI) / 360) * aspect) + 4;
      const target: Vec3 = [wide ? 0 : (span - shown) / 2, 0, 0];
      // The horizon, from the same --base the CSS stands the name on.
      const section = name?.closest<HTMLElement>("section");
      const share = section ? parseFloat(getComputedStyle(section).getPropertyValue("--base")) / 100 : 0.59;
      const horizon = (section?.offsetHeight ?? height) * share;
      if (name && !still) name.style.top = `${(horizon - name.offsetHeight).toFixed(1)}px`;
      const base = horizon / height;
      anchor[0] = target[0];
      hero = aim(shot(target, { yaw: wide ? -11 : -16, pitch: wide ? 7 : 8, distance, fov }), anchor, { x: 0.5, y: base }, aspect);
      hero.sx = wide ? hero.sx : 0;
      nameAt = project(viewProjection(toPose(hero), aspect), anchor, width, height);
      street = shot([peakTower.x, peakTower.height * 0.55, peakTower.z], {
        yaw: 38,
        pitch: 9,
        distance: wide ? 33 : 38,
        fov: 40,
        sx: 0.4,
        sy: -0.16,
      });
      // On a tall screen the statement runs across the top, so the tallest
      // roof and its flag stand below wherever that text ends.
      if (!wide) {
        const text = statement ? statement.offsetTop + statement.offsetHeight : height * 0.4;
        const flag = label?.firstElementChild ? height * 0.09 + (label.firstElementChild as HTMLElement).offsetHeight : 0;
        const roof: Vec3 = [peakTower.x, peakTower.height, peakTower.z];
        street = aim(street, roof, { x: 0.53, y: Math.min(0.72, (text + flag + 32) / height) }, aspect);
      }
      flightTop = flight ? flight.offsetTop : height;
      flightHeight = flight ? flight.offsetHeight : height;
    };

    /** Scroll position to camera progress, 0..2. */
    const progress = () => {
      const top = world.getBoundingClientRect().top;
      const y = -top;
      const toStreet = smooth(y / Math.max(1, flightTop));
      if (!calendar || !scroller) return toStreet;
      const box = calendar.getBoundingClientRect();
      const landed = y + (box.top + box.height / 2) - height * LANDING;
      const leave = flightTop + Math.max(0, flightHeight - height) * 0.7;
      const u = clamp01((y - leave) / Math.max(1, landed - leave));
      return toStreet + u * u * (3 - 2 * u);
    };

    const pointer = { x: 0, y: 0, inside: false, px: 0, py: 0 };
    const drift = { x: 0, y: 0 };
    let s = still ? 0 : progress();
    let pose = toPose(hero);
    let hover = -1;
    let raf = 0;
    let last = 0;
    let clock = 0;
    let started = 0;
    let visible = false;
    let slow = 0;

    const draw = (now: number) => {
      const dt = last ? Math.min(0.1, (now - last) / 1000) : 1 / 60;
      last = now;
      if (!started) started = now;
      clock += dt;
      const goal = still ? 0 : progress();
      s += (goal - s) * (1 - Math.exp(-dt * 11));
      if (Math.abs(goal - s) < 0.0004) s = goal;
      drift.x += (pointer.x - drift.x) * (1 - Math.exp(-dt * 3.2));
      drift.y += (pointer.y - drift.y) * (1 - Math.exp(-dt * 3.2));

      const toStreet = clamp01(s);
      const toCalendar = clamp01(s - 1);
      const free = still ? 0 : 1 - toCalendar;
      const swayed = (from: Shot, amount: number): Shot => ({
        ...from,
        yaw: from.yaw + (drift.x * 2.6 + Math.sin(clock * 0.21) * 0.9) * amount * free,
        pitch: from.pitch + (drift.y * 1.3 + Math.sin(clock * 0.17) * 0.35) * amount * free,
      });

      let land = 0;
      if (toCalendar > 0 && calendar && scroller) {
        const stageBox = stage.getBoundingClientRect();
        const box = calendar.getBoundingClientRect();
        // While the calendar is still below the fold, descend toward the
        // bottom of the screen; from there the two travel up together.
        const top = Math.min(box.top - stageBox.top, height * 0.94 - box.height);
        const target = calendarShot(
          { left: box.left - stageBox.left, top, width: box.width, height: box.height },
          weeks,
          { width, height },
          hero.fov,
        );
        pose = toPose(mixShot(swayed(street, 1), target, toCalendar));
        land = smooth((toCalendar - 0.5) / 0.48);
      } else {
        pose = toPose(mixShot(swayed(hero, 1), swayed(street, 1), toStreet));
      }

      const landed = s >= 1.999;
      world.dataset.landed = String(landed);
      const clip = scroller?.getBoundingClientRect();
      const frame: Frame = {
        pose,
        time: clock,
        build: still ? 1 : clamp01((now - started) / 1000 / BUILD_SECONDS),
        land: landed ? 1 : land,
        hover,
        clip: { left: clip ? clip.left : 0, right: clip ? clip.right : width },
      };
      renderer.render(frame);

      // The DOM parts of the picture: the name and the peak's label.
      const vp = viewProjection(pose, width / height);
      if (name && !still) {
        const at = project(vp, anchor, width, height);
        const gone = clamp01((s - 0.3) / 0.45);
        const scale = nameAt.w / Math.max(20, at.w);
        name.style.transform = `translate3d(${(at.x - nameAt.x).toFixed(2)}px, ${(at.y - nameAt.y).toFixed(2)}px, 0) scale(${scale.toFixed(4)})`;
        name.style.opacity = String(1 - gone);
        name.style.visibility = gone >= 1 ? "hidden" : "visible";
      }
      if (label) {
        const tall = peakTower.height * (1 - land);
        const at = project(vp, [peakTower.x, tall, peakTower.z], width, height);
        const shown = still ? 0 : clamp01((s - 0.72) / 0.2) * clamp01((1.42 - s) / 0.2);
        label.style.opacity = shown.toFixed(3);
        label.style.transform = `translate3d(${at.x.toFixed(1)}px, ${at.y.toFixed(1)}px, 0)`;
      }

      // Trade resolution for smoothness on slow GPUs, never the other way.
      if (dt > 1 / 34 && dt < 0.1) slow += 1;
      else slow = Math.max(0, slow - 0.5);
      if (slow > 24 && quality > 0.5) {
        slow = 0;
        quality *= 0.8;
        layout();
      }

      raf = 0;
      if (visible && !still && document.visibilityState === "visible" && !landed) raf = requestAnimationFrame(draw);
    };

    const wake = () => {
      if (raf || !visible) return;
      last = 0;
      raf = requestAnimationFrame(draw);
    };

    const findHover = () => {
      const was = hover;
      const usable = pointer.inside && s < 1.3;
      hover = usable ? pick(pose, renderer.towers, { x: pointer.px, y: pointer.py }, { width, height }) : -1;
      if (tip && (hover !== was || hover >= 0)) {
        tip.dataset.on = String(hover >= 0);
        if (hover >= 0) {
          const tower = renderer.towers[hover];
          const at = project(viewProjection(pose, width / height), [tower.x, tower.height, tower.z], width, height);
          tip.textContent = tipText(cells[hover]);
          tip.style.transform = `translate3d(${Math.min(Math.max(at.x, 130), width - 130).toFixed(1)}px, ${Math.max(at.y - 12, 90).toFixed(1)}px, 0) translate(-50%, -100%)`;
        }
      }
      if (still && hover !== was) wake();
    };

    const onPointerMove = (event: PointerEvent) => {
      const box = stage.getBoundingClientRect();
      const mouse = event.pointerType !== "touch";
      pointer.px = event.clientX - box.left;
      pointer.py = event.clientY - box.top;
      if (mouse) {
        pointer.x = (pointer.px / width) * 2 - 1;
        pointer.y = (pointer.py / height) * 2 - 1;
      }
      const target = event.target as Element | null;
      pointer.inside = mouse && !target?.closest("a, button, header");
      findHover();
    };
    const onPointerDown = (event: PointerEvent) => {
      if (event.pointerType !== "touch") return;
      const box = stage.getBoundingClientRect();
      pointer.px = event.clientX - box.left;
      pointer.py = event.clientY - box.top;
      pointer.inside = !(event.target as Element).closest("a, button, p");
      findHover();
    };
    const onPointerLeave = () => {
      pointer.x = pointer.y = 0;
      pointer.inside = false;
      findHover();
    };
    const onScroll = () => {
      if (hover >= 0) {
        pointer.inside = false;
        findHover();
      }
      wake();
    };
    const onLost = (event: Event) => {
      event.preventDefault();
      cancelAnimationFrame(raf);
      visible = false;
      reset();
      world.dataset.flat = "true";
    };

    const reset = () => {
      delete world.dataset.live;
      delete world.dataset.landed;
      name?.removeAttribute("style");
      canvas.remove();
    };

    layout();
    pose = toPose(hero);
    const resize = new ResizeObserver(() => {
      layout();
      wake();
    });
    resize.observe(stage);
    if (name) resize.observe(name);
    const seen = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      wake();
    });
    seen.observe(stage);
    window.addEventListener("scroll", onScroll, { passive: true });
    document.addEventListener("visibilitychange", wake);
    world.addEventListener("pointermove", onPointerMove, { passive: true });
    world.addEventListener("pointerdown", onPointerDown, { passive: true });
    world.addEventListener("pointerleave", onPointerLeave);
    canvas.addEventListener("webglcontextlost", onLost);

    return () => {
      cancelAnimationFrame(raf);
      resize.disconnect();
      seen.disconnect();
      window.removeEventListener("scroll", onScroll);
      document.removeEventListener("visibilitychange", wake);
      world.removeEventListener("pointermove", onPointerMove);
      world.removeEventListener("pointerdown", onPointerDown);
      world.removeEventListener("pointerleave", onPointerLeave);
      canvas.removeEventListener("webglcontextlost", onLost);
      reset();
      renderer.dispose();
    };
  }, [days]);

  const cells = calendarCells(days);
  const top = cells.reduce((best, cell) => (cell.count > best.count ? cell : best), cells[0]);

  return (
    <div ref={view} aria-hidden className="world-view">
      {top ? (
        <div data-world-peak className="world-peak">
          <span>{tipText(top)}</span>
        </div>
      ) : null}
      <div data-world-tip className="world-tip" />
    </div>
  );
}
