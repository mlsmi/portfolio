import { type CalendarCell, shortDate } from "@/lib/github/calendar";
import { type Panel, type Shot, type Tower, clamp01, panelCorners, project, toPose, viewProjection } from "@/lib/skyline/camera";
import { drops } from "@/lib/skyline/labels";
import { ramp, viewAt } from "@/lib/skyline/route";

import type { PieceState } from "./renderer";
import type { Pieces, Plan, Scene } from "./scenes";
import type { stagehand } from "./stagehand";

type View = { width: number; height: number };

type Moment = {
  here: Scene;
  next: Scene | undefined;
  flight: number;
  hold: number;
  /** How far the page has gone. */
  read: number;
  dt: number;
  /** Seconds since the city began to go up, or Infinity once nothing may move. */
  age: number;
  /** What the camera looks at. */
  seen: Shot;
  states: PieceState[];
  /** The screens as they stand just now, which is beside a set piece where that has the middle. */
  screens: Panel[];
  /** Whether the one that is the subject has gone down again, for a set piece. */
  sunk: boolean;
  /** Product screens to name: how much of each name shows. */
  named: number[];
  /** The day under the pointer, which has its own label, or -1. */
  day: number;
  /** Where in the window the marks have to end, if words come up over them (Scene.floor). */
  floor?: number;
};

const find = <T extends Element>(root: ParentNode, what: string) => root.querySelector<T>(`[data-world-${what}]`);

const write = (el: HTMLElement | null, text: string) => {
  if (el && el.textContent !== text) el.textContent = text;
};
const put = (el: HTMLElement, shows: number, x = 0, y = 0) => {
  if (shows > 0.004) el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
  el.style.opacity = shows.toFixed(3);
  el.style.visibility = shows > 0.004 ? "visible" : "hidden";
};

/**
 * The page's own words that hang on the picture: the hero name standing
 * behind the towers, the last section's words at the end of the city
 * (`stays`: the stylesheet holds them in the window until the page has
 * come up to them), the flags on single days, the ride's ticker, the names
 * at the screens, the marks on the set pieces, what stands under something
 * in the city: a product's button under its rack, a count under its tiles
 * (data-world-under, the place of a set piece), the tools in line with the
 * floors of the racks beside them (data-world-rows), the link
 * that lies on a product's screen (.screen-link), and in the strip of an
 * upright window what the picture is of, once the heading that says so has
 * gone under it.
 */
export function words(world: HTMLElement, stage: HTMLElement, cells: CalendarCell[], { still, stays }: { still: boolean; stays: boolean }) {
  const name = find<HTMLElement>(world, "name");
  const sign = stays && !still ? find<HTMLElement>(world, "sign") : null;
  const ticker = { day: find<HTMLElement>(world, "day"), count: find<HTMLElement>(world, "count"), sum: find<HTMLElement>(world, "sum") };
  const flags = Array.from(stage.querySelectorAll<HTMLElement>("[data-world-flag]")).map((el) => {
    const i = cells.findIndex((c) => c.date === el.dataset.worldFlag);
    return { el, i, peak: el.dataset.peak === "true", shown: 0, wide: 0, rise: 0, pole: 0, cut: 0 };
  });
  const marks = Array.from(stage.querySelectorAll<HTMLElement>("[data-world-mark]"), (el) => ({ el, from: 0, wide: 0, over: 0, rise: 0, cut: 0 }));
  const shelf = find<HTMLElement>(stage, "marks");
  const caption = find<HTMLElement>(stage, "caption");
  let ends = "";
  let gutter = 16;
  const labels = Array.from(stage.querySelectorAll<HTMLElement>("[data-world-label]"));
  const under = Array.from(world.querySelectorAll<HTMLElement>("[data-world-under]"), (el) => ({
    el,
    what: el.dataset.worldUnder ?? "",
    scene: el.closest("[data-beat]"),
    count: el.querySelector("dd"),
    all: Number(el.querySelector("dd")?.textContent),
    left: 0,
    x: NaN,
  }));
  const rows = find<HTMLElement>(world, "rows");
  /** Where those are in the window while their section holds. */
  let head = 0;
  const links = Array.from(world.querySelectorAll<HTMLElement>(".screen-link"), (el) => ({ el, scene: el.closest("[data-beat]"), left: 0, top: 0, place: "" }));
  const lengths = labels.map(() => 0);
  /** How far down each name hangs from its place, to stay clear of the others. */
  const down = labels.map(() => 0);
  const running: number[] = [];
  cells.reduce((n, c) => (running.push(n + c.count), n + c.count), 0);
  /** Where the ride's words stand, and until when; no flag may cross them. */
  let taken: Array<{ right: number; top: number; bottom: number; until: number }> = [];
  /** The hero's small print, which its one flag has to stay under. */
  const print = world.querySelector<HTMLElement>("[data-beat='hero'] [data-world-dry]");
  let printed = { left: 0, right: 0, bottom: 0 };

  return {
    /** Whether the strip says whose picture it shows. */
    captioned: () => caption?.dataset.on === "true",

    measure(route: Plan) {
      for (const flag of flags) {
        const label = flag.el.firstElementChild as HTMLElement | null;
        flag.wide = label?.offsetWidth ?? 0;
        flag.rise = (label?.offsetTop ?? 0) - flag.cut;
        flag.pole = -flag.rise - (label?.offsetHeight ?? 0);
      }
      taken = Array.from(world.querySelectorAll<HTMLElement>("[data-world-words] > *"), (el) => {
        const box = el.getBoundingClientRect();
        const pin = el.closest("[data-pin]")?.getBoundingClientRect().top ?? 0;
        const until = Number(el.parentElement?.dataset.worldWords || 1);
        return { right: box.right + 16, top: box.top - pin - 12, bottom: box.bottom - pin + 12, until };
      });
      if (print) printed = { left: print.offsetLeft - 16, right: print.offsetLeft + print.offsetWidth + 16, bottom: print.offsetTop + print.offsetHeight + 14 };
      // No closer to the window's edge than the page's own words (--gutter in app/globals.css).
      gutter = Math.min(56, Math.max(16, world.clientWidth * 0.04));
      for (const { el } of marks) el.style.setProperty("--shift", "0px");
      for (const mark of marks) {
        const says = mark.el.firstElementChild as HTMLElement;
        // How far left of its place it begins: most stand over it, some hang on one side of their line.
        mark.from = says.getBoundingClientRect().left - mark.el.getBoundingClientRect().left;
        mark.wide = says.offsetWidth;
        // From its place to its top, and to its foot.
        mark.over = mark.cut - says.offsetTop;
        mark.rise = mark.over - says.offsetHeight;
      }
      if (name && !still) name.style.top = `${(route.name.y - name.offsetHeight).toFixed(1)}px`;
      labels.forEach((el, i) => (lengths[i] = (el.firstElementChild as HTMLElement | null)?.offsetWidth ?? el.offsetWidth));
      for (const item of under) item.left = item.el.parentElement?.getBoundingClientRect().left ?? 0;
      // Not where it is just now: it may still be coming in.
      head = 0;
      for (let el = rows; el && !el.matches("[data-pin]"); el = el.offsetParent as HTMLElement | null) head += el.offsetTop;
      for (const link of links) {
        const box = link.el.parentElement!.getBoundingClientRect();
        const pin = link.el.closest("[data-pin]")!.getBoundingClientRect();
        // As it stands while its section holds: what is taller than the window ends with it.
        Object.assign(link, { left: box.left, top: box.top - pin.top + Math.min(0, window.innerHeight - pin.height) });
      }
    },

    /** The ride's counter, as of a day. */
    count(i: number) {
      write(ticker.day, shortDate(cells[i].date));
      write(ticker.count, cells[i].count.toLocaleString("en-US"));
      write(ticker.sum, running[i].toLocaleString("en-US"));
    },

    hang(route: Plan, pieces: Pieces, crew: ReturnType<typeof stagehand>, towers: Tower[], vp: Float32Array, { width, height }: View, moment: Moment) {
      const { here, next, flight, hold, read, dt, age, seen, states, screens, sunk, named, day, floor } = moment;
      if (name && !still) {
        const { anchor, x, y, w } = route.name;
        // An upright window soon has only pieces of its letters.
        const gone = here.kind === "hero" ? ramp(flight, 0.12, width < height ? 0.34 : 0.62) : 1;
        if (gone < 1) {
          const p = project(vp, anchor, width, height);
          name.style.transform = `translate3d(${(p.x - x).toFixed(2)}px, ${(p.y - y).toFixed(2)}px, 0) scale(${(w / Math.max(20, p.w)).toFixed(4)})`;
        }
        name.style.opacity = String(1 - gone);
        name.style.visibility = gone >= 1 ? "hidden" : "visible";
      }

      // After a strip they come up like any words of the page, and the city rises round them.
      if (sign && route.sign && !route.strip && (here.kind === "finale" || next?.kind === "finale")) {
        const { anchor } = route.sign;
        const there = here.kind === "finale";
        const p = project(vp, anchor, width, height);
        // Once there they scroll like the page, and only sway with the city.
        const at = there ? project(viewProjection(toPose(seen), width / height), anchor, width, height) : route.sign;
        const off = there ? Math.min(0, here.el.getBoundingClientRect().top) : 0;
        if (p.w > 1) sign.style.transform = `translate3d(${(p.x - at.x).toFixed(2)}px, ${(p.y - off - at.y).toFixed(2)}px, 0) scale(${(at.w / p.w).toFixed(4)})`;
      }

      // One flag at a time: the one nearest to where the ride is.
      const riding = here.kind === "ride" ? 1 : next?.kind === "ride" ? 0 : -1;
      const past = (i: number) => Math.abs(seen.target[0] + 2 - (towers[i]?.x ?? Infinity));
      const nearest = riding === 1 && flags.length ? flags.reduce((best, flag) => (past(flag.i) < past(best.i) ? flag : best), flags[0]) : null;
      // The day under the pointer has its own label, which no flag stands behind.
      const told = towers[day] && project(vp, [towers[day].x, towers[day].height, towers[day].z], width, height);
      for (const flag of flags) {
        const tower = towers[flag.i];
        if (!tower) continue;
        const p = project(vp, [tower.x, tower.height, tower.z], width, height);
        const inHero = here.kind === "hero";
        const meets = (from: number) => inHero && from < printed.right && from + flag.wide > printed.left;
        const turned = p.x + flag.wide > width || (meets(p.x) && !meets(p.x - flag.wide));
        const from = p.x - (turned ? flag.wide : 0);
        const behind = told && Math.abs(told.x - from - flag.wide / 2) < flag.wide / 2 + 110 && told.y - 50 < p.y && told.y - 10 > p.y + flag.rise;
        const crosses = behind || taken.some((box) => hold < box.until && from < box.right && p.y + flag.rise < box.bottom && p.y > box.top);
        // Its pole gets shorter before the label could slide under the header, or over the small print. On the way, with no pole left it goes.
        const cut = Math.max(0, (meets(from) ? printed.bottom : route.ceiling) - p.y - flag.rise);
        let want = 0;
        if (riding === 1) {
          want = flag === nearest && !crosses ? ramp(12 - past(flag.i), 0, 3) * (1 - ramp(flight, 0, 0.2)) * ramp(width - p.x, 10, 26) : 0;
        } else if (flag.peak && here.kind === "hero" && width > height && !behind) {
          // The skyline's one label, once the city is up.
          want = ramp(age, 2.2, 3.1) * (1 - ramp(flight, 0, 0.16));
        }
        if (riding === 1) want *= 1 - ramp(cut, flag.pole - 22, flag.pole - 6);
        flag.shown = still || (want === 0 && riding !== 1) ? want : flag.shown + (want - flag.shown) * (1 - Math.exp(-dt * 12));
        put(flag.el, flag.shown, p.x, p.y);
        flag.el.dataset.turned = String(turned);
        if (Math.abs(cut - flag.cut) > 0.5) flag.el.style.setProperty("--cut", `${(flag.cut = cut).toFixed(1)}px`);
      }

      const end = floor === undefined || floor > height ? "" : `${Math.max(0, floor).toFixed(0)}px`;
      if (end !== ends) shelf?.style.setProperty("--floor", (ends = end));
      for (const item of marks) {
        const { el, from, wide } = item;
        const mark = crew.mark(route, pieces, el.dataset.worldMark ?? "", states);
        if (!mark || mark.shows <= 0) {
          put(el, 0);
          continue;
        }
        if (mark.names) write(el.querySelector("b"), mark.names);
        if (mark.says) write(el.querySelector("[data-says]"), mark.says);
        const p = project(vp, mark.at, width, height);
        // What it names has left the window.
        const shows = mark.shows * ramp(Math.min(p.x, width - p.x), -28, -4);
        // World units to pixels where it stands, for what has to keep its size against the piece.
        el.style.setProperty("--unit", `${(height / (2 * Math.tan((seen.fov * Math.PI) / 360) * Math.max(1, p.w))).toFixed(2)}px`);
        // Its words stay in the window.
        const shift = wide + gutter * 2 < width ? Math.max(gutter, Math.min(width - gutter - wide, p.x + from)) - p.x - from : 0;
        el.style.setProperty("--shift", `${shift.toFixed(1)}px`);
        // And clear of the header: the line it is on gets shorter.
        const cut = Math.min(Math.max(0, item.rise - 4), Math.max(0, route.ceiling - p.y + item.over));
        if (Math.abs(cut - item.cut) > 0.5) el.style.setProperty("--cut", `${(item.cut = cut).toFixed(1)}px`);
        put(el, shows, p.x, p.y);
      }

      if (named.some((shows) => shows > 0.004)) {
        const hung = route.panels.slice(0, labels.length).map((panel, i) => ({ ...project(vp, [panel.x, 0, panel.z], width, height), half: lengths[i] / 2 }));
        drops(hung).forEach((drop, i) => {
          down[i] += (drop - down[i]) * (1 - Math.exp(-dt * 10));
          put(labels[i], clamp01(named[i]), hung[i].x, hung[i].y + down[i]);
        });
      } else {
        labels.forEach((el) => put(el, 0));
      }
      for (const item of under) {
        if (item.scene !== here.el && item.scene !== next?.el) continue;
        if (item.count) {
          // It counts the tiles of its stack as they land.
          write(item.count, String(Math.round(item.all * (route.strip ? 1 : crew.stacked()))));
        }
        const place = crew.place(route, pieces, item.what);
        const x = place ? project(vp, place, width, height).x - item.left : 0;
        if (Math.abs(x - item.x) < 0.2) continue;
        item.x = x;
        item.el.style.setProperty("--x", `${x.toFixed(1)}px`);
      }

      if (rows && !route.strip && (here.kind === "stack" || next?.kind === "stack")) {
        const [low, high] = ["racks:foot", "racks:head"].map((what) => project(vp, crew.place(route, pieces, what)!, width, height).y - head);
        rows.style.setProperty("--foot", `${low.toFixed(1)}px`);
        rows.style.setProperty("--tall", `${(low - high).toFixed(1)}px`);
      }

      if (caption && route.strip) {
        const { on, off } = viewAt(hold, here.captions.length, here.rests);
        const told = here.captions[off < 0.5 ? on : on + 1];
        // The heading names it for as long as it is there, but does not say how old a picture is.
        const headed = read > here.headed;
        const shows = !!told && (headed || !!told.first) && flight < 0.1 && Math.min(off, 1 - off) < 0.25;
        caption.dataset.on = String(shows);
        if (shows) {
          write(caption.querySelector("b"), headed ? told.name : "");
          write(caption.querySelector("span"), told.says);
        }
      }

      const link = flight === 0 && !route.strip ? links.find(({ scene }) => scene === here.el) : undefined;
      const [on] = here.lit;
      if (link) link.el.hidden = sunk;
      if (link && on !== undefined && !sunk) {
        const corners = panelCorners(screens[on]).map((corner) => project(vp, corner, width, height));
        const [xs, ys] = [corners.map((p) => p.x), corners.map((p) => p.y)];
        const [left, top] = [Math.min(...xs), Math.min(...ys)];
        const px = (n: number) => `${Math.round(n)}px`;
        const place = `${px(left - link.left)} ${px(top - link.top)} ${px(Math.max(...xs) - left)} ${px(Math.max(...ys) - top)}`;
        if (place !== link.place) {
          link.place = place;
          const [x, y, w, h] = place.split(" ");
          // Moved by a transform alone, and so is what stands at its foot: the page's own layout does not shift.
          Object.assign(link.el.style, { inset: "0 auto auto 0", transform: `translate(${x}, ${y})`, width: w, height: h });
          link.el.style.setProperty("--tall", h);
          link.el.dataset.placed = "";
        }
      }
    },

    reset() {
      name?.removeAttribute("style");
      sign?.removeAttribute("style");
      links.forEach(({ el }) => {
        el.removeAttribute("style");
        delete el.dataset.placed;
      });
    },
  };
}
