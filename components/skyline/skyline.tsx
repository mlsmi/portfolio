"use client";

import { useEffect, useRef, useState } from "react";

import type { Flag } from "@/lib/cases/flags";
import { type PackedDays, calendarCells, shortDate, tipText, unpackDays, weekCount } from "@/lib/github/calendar";
import { type Shot, clamp01, pick, pickPanel, project, toPose, viewProjection } from "@/lib/skyline/camera";
import { STRAIGHT, fly, locate, ramp, screenState } from "@/lib/skyline/route";
import { motionPaused, onMotionChange } from "@/lib/motion";

import { DRAWINGS, type Drawing } from "./drawings";
import { type Frame, type Region, SkylineRenderer } from "./renderer";
import { type Plan, type Scene, plan } from "./scenes";

const BUILD_SECONDS = 2.6;
/** Rendering gives way to smoothness past this many device pixels. */
const MAX_PIXELS = 3_600_000;
const MAX_PIXELS_TOUCH = 1_700_000;
/** Ambient motion alone runs at half the display's rate, near 30 fps. */
const IDLE_FRAME = 1 / 34;
/** Asked for by the visitor, or too low a window to stage anything in. */
const STILL = ["(prefers-reduced-motion: reduce)", "(max-height: 29.99rem)"];
const WHOLE: Region = [0, 0, 1, 1];

/** One product's screen: where its picture comes from. */
type Feed = {
  el: HTMLElement;
  image: HTMLImageElement | null;
  video: HTMLVideoElement | null;
  drawing: { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D; draw: Drawing } | null;
  region: Region;
  painted: "none" | "image" | "video" | "drawing";
  videoTime: number;
  metered: number;
};

/**
 * The city the whole page takes place in: one tower per day of the GitHub
 * calendar, and the eight products as lit screens standing in it
 * (components/skyline/renderer.ts draws both). One camera flies through it
 * with the scroll; components/skyline/scenes.ts plans its route from the
 * layout:
 *
 *   the skyline with the hero name behind it, a ride through the year, the
 *   landing on the SVG calendar, take-off over all eight screens, a stop at
 *   each product, and the whole city again behind the contact form.
 *
 * This only ever enhances: names, copy, pictures and calendar are ordinary
 * server HTML found through data attributes in the surrounding .world.
 * Scrolling is native, nothing is hijacked. While WebGL runs, data-live on
 * .world hides the pictures the city shows instead. Without WebGL2
 * data-flat collapses the page to plain sections; with reduced motion, or
 * in a very low window, the city is one still frame behind the hero.
 */
export function Skyline({ days: packed, flags }: { days: PackedDays; flags: Flag[] }) {
  const view = useRef<HTMLDivElement>(null);
  // Counts how often the answer to STILL has changed: each time, start over.
  const [turn, setTurn] = useState(0);

  useEffect(() => {
    const stage = view.current;
    const world = stage?.closest<HTMLElement>(".world");
    const days = unpackDays(packed);
    if (!stage || !world || days.length === 0) return;

    const cells = calendarCells(days);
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

    const find = <T extends Element>(what: string) => world.querySelector<T>(`[data-world-${what}]`);
    const name = find<HTMLElement>("name");
    const ticker = { day: find<HTMLElement>("day"), count: find<HTMLElement>("count"), sum: find<HTMLElement>("sum") };
    const tip = stage.querySelector<HTMLElement>("[data-world-tip]");
    const flagEls = Array.from(stage.querySelectorAll<HTMLElement>("[data-world-flag]")).map((el) => {
      const i = cells.findIndex((c) => c.date === el.dataset.worldFlag);
      return { el, i, peak: el.dataset.peak === "true", shown: 0, wide: 0, rise: 0 };
    });
    const queries = STILL.map((query) => window.matchMedia(query));
    const still = queries.some((query) => query.matches);
    const touch = window.matchMedia("(pointer: coarse)").matches;
    // Between two sections scroll timelines hold the copy where it stands
    // (.pin in app/world.css). Without them it travels with the page, and
    // the picture that belongs to it goes along.
    const stays = CSS.supports("animation-timeline: view()");
    world.dataset.live = still ? "still" : "full";

    const peak = cells.reduce((best, cell, i) => (cell.count > cells[best].count ? i : best), 0);
    const running: number[] = [];
    cells.reduce((n, c) => (running.push(n + c.count), n + c.count), 0);

    const feeds: Feed[] = Array.from(world.querySelectorAll<HTMLElement>("[data-world-screen]")).map((el) => {
      const draw = DRAWINGS[el.dataset.worldScreen ?? ""]?.(el);
      let drawing: Feed["drawing"] = null;
      if (draw) {
        const sheet = document.createElement("canvas");
        sheet.width = draw.width;
        sheet.height = draw.height;
        const ctx = sheet.getContext("2d");
        if (ctx) drawing = { canvas: sheet, ctx, draw };
      }
      const crop = el.dataset.crop?.split(",").map(Number);
      const region = crop?.length === 4 ? (crop as Region) : WHOLE;
      return { el, image: el.querySelector("img"), video: el.querySelector("video"), drawing, region, painted: "none", videoTime: -1, metered: 0 };
    });

    let width = 0;
    let height = 0;
    let quality = 1;
    let route: Plan | null = null;
    /** Where the ride's words stand, and until when; no flag may cross them. */
    let words: Array<{ right: number; top: number; bottom: number; until: number }> = [];

    const layout = () => {
      width = stage.clientWidth;
      height = stage.clientHeight;
      if (!width || !height) return;
      const most = touch ? MAX_PIXELS_TOUCH : MAX_PIXELS;
      const ratio = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(most / (width * height))) * quality;
      renderer.resize(width, height, ratio);
      // One taller than the window scrolls through before it holds.
      for (const pin of world.querySelectorAll<HTMLElement>("[data-pin]")) {
        pin.style.setProperty("--over", `${still ? 0 : Math.max(0, pin.offsetHeight - height)}px`);
      }
      for (const flag of flagEls) {
        const label = flag.el.firstElementChild as HTMLElement | null;
        flag.wide = label?.offsetWidth ?? 0;
        flag.rise = label?.offsetTop ?? 0;
      }
      words = Array.from(world.querySelectorAll<HTMLElement>("[data-world-words] > *"), (el) => {
        const box = el.getBoundingClientRect();
        const pin = el.closest("[data-pin]")?.getBoundingClientRect().top ?? 0;
        const until = Number(el.parentElement?.dataset.worldWords || 1);
        return { right: box.right + 16, top: box.top - pin - 12, bottom: box.bottom - pin + 12, until };
      });
      route = plan(world, { width, height }, weeks, renderer.towers[peak].x);
      renderer.setPanels(
        route.panels,
        feeds.map((feed) => feed.region),
      );
      if (name && !still) name.style.top = `${(route.name.y - name.offsetHeight).toFixed(1)}px`;
    };

    const scrolled = () => -world.getBoundingClientRect().top;
    const pointer = { x: 0, y: 0, inside: false, px: 0, py: 0 };
    const drift = { x: 0, y: 0 };
    let y = still ? 0 : scrolled();
    let frame: Frame | null = null;
    let hover = -1;
    /** A product singled out from the index, or by pointing at its screen. */
    let singled = -1;
    const dim = new Array<number>(feeds.length).fill(1);
    let raf = 0;
    let last = 0;
    let clock = 0;
    let started = 0;
    let visible = false;
    let slow = 0;
    let calm = 0;
    let idle = 0;
    let loading = false;

    /** Pictures load once the ride is under way, not with the page. */
    const load = () => {
      if (loading) return;
      loading = true;
      for (const feed of feeds) if (feed.image) feed.image.loading = "eager";
    };

    /** Bring the pictures on the screens that are showing up to date. */
    const project2d = (power: number[]) => {
      feeds.forEach((feed, i) => {
        const on = power[i] > 0.01;
        const { video, image, drawing } = feed;
        if (video) {
          const play = on && !motionPaused();
          if (play && video.paused) {
            if (video.preload !== "auto") video.preload = "auto";
            video.play().catch(() => {});
          } else if (!play && !video.paused) video.pause();
          if (on && video.readyState >= 2 && video.currentTime !== feed.videoTime) {
            feed.videoTime = video.currentTime;
            const meter = clock - feed.metered > 0.2;
            if (meter) feed.metered = clock;
            renderer.paint(i, video, meter || feed.painted !== "video");
            feed.painted = "video";
          }
        }
        if (drawing && on) {
          drawing.draw.draw(drawing.ctx, clock);
          renderer.paint(i, drawing.canvas, feed.painted !== "drawing");
          feed.painted = "drawing";
        } else if (feed.painted === "none" && image?.complete && image.naturalWidth > 0) {
          renderer.paint(i, image);
          feed.painted = "image";
        }
      });
    };

    const draw = (now: number) => {
      raf = 0;
      if (!route) return;
      const dt = last ? Math.min(0.1, (now - last) / 1000) : 1 / 60;
      const paused = motionPaused();
      const goal = still ? 0 : scrolled();
      const moving = Math.abs(goal - y) > 0.3 || Math.abs(pointer.x - drift.x) + Math.abs(pointer.y - drift.y) > 0.01;
      // At rest only the ambient life moves: half the frames will do.
      if (!moving && started && now - started > BUILD_SECONDS * 1000 && last && dt < IDLE_FRAME) {
        raf = requestAnimationFrame(draw);
        return;
      }
      last = now;
      if (!started) started = now;
      if (!paused) clock += dt;
      // A long jump (a link to a section) cuts instead of racing there.
      y = Math.abs(goal - y) > height * 2.2 ? goal : y + (goal - y) * (1 - Math.exp(-dt * 11));
      if (Math.abs(goal - y) < 0.4) y = goal;
      drift.x += (pointer.x - drift.x) * (1 - Math.exp(-dt * 3.2));
      drift.y += (pointer.y - drift.y) * (1 - Math.exp(-dt * 3.2));

      const { scenes, panels, covered } = route;
      const covering = y > covered.from + 1 && y < covered.to - 1;
      const { at, hold, flight } = locate(scenes, y);
      const here = scenes[at];
      const next = scenes[at + 1];
      const from = here.shot(hold);
      const sway = still || paused ? 0 : 1;
      const swayed = (s: Shot, amount: number): Shot => ({
        ...s,
        yaw: s.yaw + (drift.x * 2.4 + Math.sin(clock * 0.21) * 0.8) * amount * sway,
        pitch: s.pitch + (drift.y * 1.2 + Math.sin(clock * 0.17) * 0.3) * amount * sway,
      });

      // ---- the camera ----
      const onCalendar = here.kind === "calendar" && flight === 0;
      const arriving = next?.kind === "calendar" ? flight : 0;
      const leaving = here.kind === "calendar" ? flight : 0;
      const hang = (s: Shot, { hung }: Scene): Shot => {
        if (!hung) return s;
        const off = hung.el.getBoundingClientRect().top - hung.rest;
        const slid = hung.loose || !stays ? off : Math.max(-hung.over, Math.min(0, off));
        return slid ? { ...s, sy: s.sy - (slid / height) * 2 } : s;
      };
      // Straight down on the calendar nothing may sway off its square.
      const start = hang(here.kind === "calendar" ? from : swayed(from, 1), here);
      const end = next && hang(arriving ? next.shot(0) : swayed(next.shot(0), leaving || 1), next);
      const over = end && flight > 0 ? fly(start, end, flight, leaving ? STRAIGHT : next.way) : start;
      // Between two of a phone's stops the first one's copy still covers the
      // top of the window: the flight is seen in the gap that opens under it.
      if (end && flight > 0 && here.hung?.loose && next.hung?.loose) over.sy = start.sy + (end.sy - start.sy) * ramp(flight, 0, 0.3);
      const pose = toPose(over);
      const land = onCalendar ? 1 : arriving ? ramp(arriving, 0.46, 0.97) : leaving ? 1 - ramp(leaving, 0.03, 0.5) : 0;
      // Judged on the real scroll position, so the swap back happens in
      // the frame the calendar starts to move.
      const landed = onCalendar && goal <= here.leave + 0.5 && y >= here.enter - 0.5;
      world.dataset.landed = String(landed);

      // ---- the screens ----
      const lit = screenState(panels.length, here.lit, next?.lit ?? here.lit, flight);
      const crowd = here.kind === "overview" || here.kind === "finale";
      dim.forEach((d, i) => {
        const want = crowd && singled >= 0 && singled !== i ? 0.22 : 1;
        dim[i] = d + (want - d) * (1 - Math.exp(-dt * 9));
        lit.power[i] *= dim[i] * (crowd ? 0.94 + 0.06 * Math.sin(clock * 1.3 + i * 2) : 1);
      });
      const tint = here.tint + ((next?.tint ?? here.tint) - here.tint) * ramp(flight, 0.2, 0.85);
      if (at >= 1 || flight > 0.6) load();
      project2d(covering ? lit.power.map(() => 0) : lit.power);

      // ---- the ride's day ----
      const riding = here.kind === "ride" ? 1 : next?.kind === "ride" ? 0 : -1;
      let today = -1;
      if (riding === 1) {
        today = Math.min(cells.length - 1, Math.round(clamp01(hold) * (cells.length - 1)));
        if (flight > 0.25) today = -1;
      }
      if (ticker.day && (riding >= 0 || arriving || onCalendar)) {
        const i = riding === 0 ? 0 : today >= 0 ? today : cells.length - 1;
        const set = (el: HTMLElement | null, text: string) => {
          if (el && el.textContent !== text) el.textContent = text;
        };
        set(ticker.day, shortDate(cells[i].date));
        set(ticker.count, cells[i].count.toLocaleString("en-US"));
        set(ticker.sum, running[i].toLocaleString("en-US"));
      }

      const seen = next && flight > 0 ? fly(from, next.shot(0), flight, next.way) : from;
      frame = {
        pose,
        time: clock,
        build: still || paused ? 1 : clamp01((now - started) / 1000 / BUILD_SECONDS),
        land: landed ? 1 : land,
        hover: today >= 0 && hover < 0 ? today : hover,
        fold: route.fold,
        focus: seen.distance,
        power: lit.power,
        risen: lit.risen,
        tint,
        // Two products' light at once is a muddy sky: less of it, then.
        air: here.tint === 1 || next?.tint === 1 ? 1 - 0.45 * Math.sin(Math.PI * ramp(flight, 0.08, 0.9)) : 1,
      };
      if (!landed && !covering) renderer.render(frame);

      // ---- the page's own parts of the picture ----
      const vp = viewProjection(pose, width / height);
      if (name && !still) {
        const { anchor, x, y: ny, w } = route.name;
        const gone = here.kind === "hero" ? ramp(flight, 0.12, 0.62) : 1;
        if (gone < 1) {
          const p = project(vp, anchor, width, height);
          name.style.transform = `translate3d(${(p.x - x).toFixed(2)}px, ${(p.y - ny).toFixed(2)}px, 0) scale(${(w / Math.max(20, p.w)).toFixed(4)})`;
        }
        name.style.opacity = String(1 - gone);
        name.style.visibility = gone >= 1 ? "hidden" : "visible";
      }
      // One flag at a time: the one nearest to where the ride is.
      const past = (i: number) => Math.abs(seen.target[0] + 2 - (renderer.towers[i]?.x ?? Infinity));
      const nearest = riding === 1 ? flagEls.reduce((best, flag) => (past(flag.i) < past(best.i) ? flag : best), flagEls[0]) : null;
      for (const flag of flagEls) {
        const tower = renderer.towers[flag.i];
        if (!tower) continue;
        const p = project(vp, [tower.x, tower.height, tower.z], width, height);
        const turned = p.x + flag.wide > width;
        const from = p.x - (turned ? flag.wide : 0);
        const crosses = words.some((box) => hold < box.until && from < box.right && p.y + flag.rise < box.bottom && p.y > box.top);
        let want = 0;
        if (riding === 1) {
          want = flag === nearest && !crosses ? ramp(12 - past(flag.i), 0, 3) * (1 - ramp(flight, 0, 0.2)) : 0;
        } else if (flag.peak && here.kind === "hero" && width > height) {
          // The skyline's one label, once the city is up.
          const up = still || paused ? 1 : ramp((now - started) / 1000, BUILD_SECONDS - 0.4, BUILD_SECONDS + 0.5);
          want = up * (1 - ramp(flight, 0, 0.16));
        }
        flag.shown = still || want === 0 && riding !== 1 ? want : flag.shown + (want - flag.shown) * (1 - Math.exp(-dt * 12));
        if (flag.shown > 0.004) {
          flag.el.style.transform = `translate3d(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px, 0)`;
          flag.el.dataset.turned = String(turned);
        }
        flag.el.style.opacity = flag.shown.toFixed(3);
        flag.el.style.visibility = flag.shown > 0.004 ? "visible" : "hidden";
      }

      // Trade resolution for smoothness on slow GPUs; take it back once
      // things have run smoothly for a while.
      if (moving && dt > 1 / 34 && dt < 0.1) {
        slow += 1;
        calm = 0;
      } else {
        slow = Math.max(0, slow - 0.5);
        calm += dt;
      }
      if (slow > 24 && quality > 0.5) {
        slow = 0;
        quality = Math.max(0.5, quality * 0.8);
        layout();
      } else if (calm > 12 && quality < 1) {
        calm = -30;
        quality = Math.min(1, quality * 1.12);
        layout();
      }

      const alive = !paused || moving || (started > 0 && now - started < 400);
      idle = alive ? 0 : idle + 1;
      if (visible && !still && document.visibilityState === "visible" && idle < 3 && !(landed && !moving) && !(covering && !moving)) {
        raf = requestAnimationFrame(draw);
      }
    };

    const wake = () => {
      idle = 0;
      if (raf || !visible) return;
      last = 0;
      raf = requestAnimationFrame(draw);
    };

    const findHover = () => {
      if (!frame || !route) return;
      const place = locate(route.scenes, y);
      const kind = route.scenes[place.at].kind;
      const at = { x: pointer.px, y: pointer.py };
      const size = { width, height };
      const usable = pointer.inside && (kind === "hero" || kind === "ride") && (kind !== "ride" || place.flight < 0.3);
      const was = hover;
      hover = usable ? pick(frame.pose, renderer.towers, at, size) : -1;
      if (tip && (hover !== was || hover >= 0)) {
        tip.dataset.on = String(hover >= 0);
        if (hover >= 0) {
          const tower = renderer.towers[hover];
          const p = project(viewProjection(frame.pose, width / height), [tower.x, tower.height, tower.z], width, height);
          tip.textContent = tipText(cells[hover]);
          tip.style.transform = `translate3d(${Math.min(Math.max(p.x, 130), width - 130).toFixed(1)}px, ${Math.max(p.y - 12, 90).toFixed(1)}px, 0) translate(-50%, -100%)`;
        }
      }
      // Over the whole city each screen is a way to its product.
      const crowd = kind === "overview" && place.flight < 0.2;
      const onScreen = crowd && pointer.inside ? pickPanel(frame.pose, route.panels, at, size) : -1;
      if (onScreen >= 0 || world.style.cursor) {
        singled = onScreen;
        world.style.cursor = onScreen >= 0 ? "pointer" : "";
        mark();
      }
      if (still && hover !== was) wake();
    };

    /** Shows in the index which screen is singled out. */
    const mark = () => {
      world.querySelectorAll<HTMLElement>("[data-world-link]").forEach((link) => {
        link.dataset.on = String(Number(link.dataset.worldLink) === singled);
      });
    };

    const blocked = (target: EventTarget | null) => !!(target as Element | null)?.closest?.("a, button, header, input, textarea, label, [popover]");
    const onPointerMove = (event: PointerEvent) => {
      const box = stage.getBoundingClientRect();
      const mouse = event.pointerType !== "touch";
      pointer.px = event.clientX - box.left;
      pointer.py = event.clientY - box.top;
      if (mouse) {
        pointer.x = (pointer.px / width) * 2 - 1;
        pointer.y = (pointer.py / height) * 2 - 1;
      }
      pointer.inside = mouse && !blocked(event.target);
      const link = (event.target as Element | null)?.closest?.<HTMLElement>("[data-world-link]");
      if (link) {
        singled = Number(link.dataset.worldLink);
        mark();
      } else if (!world.style.cursor && singled >= 0) {
        singled = -1;
        mark();
      }
      findHover();
      wake();
    };
    const onPointerDown = (event: PointerEvent) => {
      if (event.pointerType !== "touch") return;
      const box = stage.getBoundingClientRect();
      pointer.px = event.clientX - box.left;
      pointer.py = event.clientY - box.top;
      pointer.inside = !blocked(event.target);
      findHover();
    };
    const onPointerLeave = () => {
      pointer.x = pointer.y = 0;
      pointer.inside = false;
      singled = -1;
      mark();
      findHover();
    };
    const onClick = (event: MouseEvent) => {
      if (!world.style.cursor || singled < 0 || blocked(event.target)) return;
      world.querySelector<HTMLAnchorElement>(`[data-world-link="${singled}"]`)?.click();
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
      world.querySelectorAll<HTMLElement>("[data-pin]").forEach((pin) => pin.style.removeProperty("--over"));
      world.style.cursor = "";
      name?.removeAttribute("style");
      canvas.remove();
    };

    layout();
    const restart = () => setTurn((n) => n + 1);
    queries.forEach((query) => query.addEventListener("change", restart));
    const relayout = () => {
      layout();
      wake();
    };
    const resize = new ResizeObserver(relayout);
    resize.observe(stage);
    resize.observe(world);
    if (name) resize.observe(name);
    const seen = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      wake();
    });
    seen.observe(stage);
    const offMotion = onMotionChange(wake);
    const onPicture = () => wake();
    feeds.forEach(({ image, video }) => {
      image?.addEventListener("load", onPicture);
      video?.addEventListener("loadeddata", onPicture);
    });
    window.addEventListener("scroll", onScroll, { passive: true });
    document.addEventListener("visibilitychange", wake);
    world.addEventListener("pointermove", onPointerMove, { passive: true });
    world.addEventListener("pointerdown", onPointerDown, { passive: true });
    world.addEventListener("pointerleave", onPointerLeave);
    world.addEventListener("click", onClick);
    canvas.addEventListener("webglcontextlost", onLost);

    return () => {
      cancelAnimationFrame(raf);
      queries.forEach((query) => query.removeEventListener("change", restart));
      resize.disconnect();
      seen.disconnect();
      offMotion();
      feeds.forEach(({ image, video }) => {
        image?.removeEventListener("load", onPicture);
        video?.removeEventListener("loadeddata", onPicture);
        video?.pause();
      });
      window.removeEventListener("scroll", onScroll);
      document.removeEventListener("visibilitychange", wake);
      world.removeEventListener("pointermove", onPointerMove);
      world.removeEventListener("pointerdown", onPointerDown);
      world.removeEventListener("pointerleave", onPointerLeave);
      world.removeEventListener("click", onClick);
      canvas.removeEventListener("webglcontextlost", onLost);
      reset();
      renderer.dispose();
    };
  }, [packed, turn]);

  return (
    <div ref={view} aria-hidden className="world-view">
      {flags.map((flag) => (
        <div key={flag.date} data-world-flag={flag.date} data-peak={flag.peak} className="world-flag">
          <p>
            <b>{shortDate(flag.date)}</b>
            {flag.text}
          </p>
        </div>
      ))}
      <div data-world-tip className="world-tip" />
    </div>
  );
}
