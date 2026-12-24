import { setCityRuns } from "@/lib/city";
import { type CalendarCell, tipText } from "@/lib/github/calendar";
import { type Panel, type Pose, type Tower, type Vec3, pick, pickPanel, project, viewProjection } from "@/lib/skyline/camera";
import { meets } from "@/lib/skyline/globe";
import { locate } from "@/lib/skyline/route";
import { rove } from "@/lib/roving";

import { GLOBE, PLACE, type Plan, unstood } from "./scenes";

type Look = { pose: Pose; screens: Panel[]; route: Plan; towers: Tower[]; y: number; width: number; height: number };

const TAKEN = "a, button, header, input, textarea, label, dialog, [popover]";
/** What can be picked among the words, to be shown in the city. */
const PICKS = "[data-world-pick], [data-world-block], [data-world-catch]";

/** Says of a pick whether it is the one singled out, to the eye and to a screen reader. */
export function single(pick: HTMLElement, on: boolean) {
  pick.dataset.on = String(on);
  pick.querySelector("button")?.setAttribute("aria-pressed", String(on));
}

/** The words of a pick, after its count where that stands beside them. */
const wordsOf = (pick: Element) =>
  Array.from(pick.querySelectorAll("dd, .pick-out"), (el) => el.textContent?.trim())
    .reverse()
    .join(" ")
    .replace(/\s+/g, " ");

/**
 * What the pointer is on: a day of the city, whose date and count come up,
 * or over the whole row a product's screen, which leads to its stop.
 * Pointing at a product in the index singles its screen out the same way.
 * In the strip of an upright window the words lie under the picture, so
 * there the screen itself is a button to the product.
 */
export function pointing(world: HTMLElement, stage: HTMLElement, cells: CalendarCell[], look: () => Look | null, on: { target: (el: Element | null) => void; wake: () => void; still: boolean }) {
  const tip = stage.querySelector<HTMLElement>("[data-world-tip]");
  const said = world.querySelector<HTMLElement>("[data-world-said]");
  // One still picture has nothing to answer with.
  setCityRuns(!on.still);
  const screens = Array.from(world.querySelectorAll<HTMLElement>("[data-world-screen]"));
  const at = { x: 0, y: 0, inside: false };
  const state = {
    /** -1..1 from the middle of the window: the camera leans after it a little. */
    x: 0,
    y: 0,
    /** Index of the day under it, or -1. */
    day: -1,
    /** Index of the product singled out, or -1. */
    product: -1,
    /** Index of the product whose screen it is on, or -1. */
    spot: -1,
    /** Where it is on the globe, seen from the middle of that, or null. */
    globe: null as Vec3 | null,
  };

  const choose = (product: number) => {
    if (product === state.product) return;
    state.product = product;
    world.querySelectorAll<HTMLElement>("[data-world-link]").forEach((link) => {
      link.dataset.on = String(Number(link.dataset.worldLink) === product);
    });
  };

  const find = () => {
    const view = look();
    if (!view) return;
    const { pose, route, towers, width, height } = view;
    const place = locate(route.scenes, view.y);
    const kind = route.scenes[place.at].kind;
    const size = { width, height };
    const usable = at.inside && (kind === "hero" || (kind === "ride" && place.flight < 0.5));
    const was = state.day;
    state.day = usable ? pick(pose, towers, at, size) : -1;
    if (tip && (state.day !== was || state.day >= 0)) {
      tip.dataset.on = String(state.day >= 0);
      if (state.day >= 0) {
        const tower = towers[state.day];
        const p = project(viewProjection(pose, width / height), [tower.x, tower.height, tower.z], width, height);
        tip.textContent = tipText(cells[state.day]);
        tip.style.transform = `translate3d(${Math.min(Math.max(p.x, 130), width - 130).toFixed(1)}px, ${Math.max(p.y - 12, 90).toFixed(1)}px, 0) translate(-50%, -100%)`;
      }
    }
    // Over the whole city each screen is a way to its product.
    const crowd = kind === "overview" && place.flight < 0.2;
    const screen = crowd && at.inside ? pickPanel(pose, route.panels, at, size) : -1;
    if (screen >= 0 || world.style.cursor) {
      choose(screen);
      world.style.cursor = screen >= 0 ? "pointer" : "";
    }
    const { stands, scenes } = route;
    const turning = at.inside && place.flight < 0.15 && scenes[place.at].pieces.has(PLACE.globe);
    const [x, y, z, turn] = stands[PLACE.globe];
    const met = turning ? meets(pose, at, size, [x, y, z], GLOBE.radius) : null;
    state.globe = met && unstood(met, turn);
    if (state.day !== was) on.wake();
  };

  /** The product whose screen in the strip it is on, or -1. */
  const billboard = (target: EventTarget | null) => {
    const view = (target as Element | null)?.closest?.("[data-world-shield]") && look();
    if (!view) return -1;
    const { pose, route, width, height } = view;
    const { at: on, flight } = locate(route.scenes, view.y);
    const { kind, lit } = route.scenes[on];
    const screen = flight < 0.1 && kind !== "stack" ? pickPanel(pose, view.screens, at, { width, height }) : -1;
    return lit.has(screen) && linkOn(screen) ? screen : -1;
  };
  const linkOn = (screen: number) => screens[screen]?.parentElement?.querySelector<HTMLElement>(".screen-link");

  const blocked = (target: EventTarget | null) => !!(target as Element | null)?.closest?.(TAKEN);
  const locateIn = (event: PointerEvent) => {
    const box = stage.getBoundingClientRect();
    at.x = event.clientX - box.left;
    at.y = event.clientY - box.top;
    at.inside = !blocked(event.target);
    return box;
  };
  const move = (event: PointerEvent) => {
    // A finger that moves scrolls the page.
    if (event.pointerType === "touch") return;
    const box = locateIn(event);
    state.x = (at.x / box.width) * 2 - 1;
    state.y = (at.y / box.height) * 2 - 1;
    const target = event.target as Element | null;
    const link = target?.closest?.<HTMLElement>("[data-world-link]");
    if (link) choose(Number(link.dataset.worldLink));
    else if (!world.style.cursor) choose(-1);
    const spot = event.pointerType === "mouse" ? target?.closest?.<HTMLElement>("[data-world-screen]") : null;
    const sign = billboard(target);
    state.spot = spot ? screens.indexOf(spot) : sign;
    on.target(target);
    find();
    if (sign >= 0) world.style.cursor = "pointer";
    on.wake();
  };
  /** A finger on a screen in the strip lights it up for as long as it is there. */
  const down = (event: PointerEvent) => {
    if (event.pointerType !== "touch") return;
    locateIn(event);
    state.spot = billboard(event.target);
    if (state.spot >= 0) on.wake();
  };
  const cancel = () => {
    if (state.spot >= 0) on.wake();
    state.spot = -1;
  };
  const up = (event: PointerEvent) => {
    // A tap: a finger that scrolls is called off before it is lifted. What it has picked stays until it taps somewhere else.
    if (event.pointerType !== "touch") return;
    cancel();
    locateIn(event);
    find();
    if (!(event.target as Element | null)?.closest?.(PICKS)) on.target(null);
  };
  const leave = (event: PointerEvent) => {
    // A finger is gone as soon as it is lifted.
    if (event.pointerType === "touch") return;
    state.x = state.y = 0;
    state.spot = -1;
    at.inside = false;
    choose(-1);
    on.target(null);
    find();
  };
  const click = (event: MouseEvent) => {
    // A finger or a key has not pointed at it before.
    const pick = (event.target as Element | null)?.closest?.(PICKS);
    if (pick) {
      on.target(pick);
      on.wake();
      const words = wordsOf(pick);
      if (said && words) said.textContent = `Lit up in the city: ${words}`;
      return;
    }
    // What a button does to a set piece wants to be seen.
    const acts = (event.target as Element | null)?.closest?.("[data-world-acts]");
    if (acts) {
      on.target(acts);
      on.wake();
      return;
    }
    locateIn(event as PointerEvent);
    const sign = billboard(event.target);
    if (sign >= 0) return linkOn(sign)?.click();
    if (!world.style.cursor || state.product < 0 || blocked(event.target)) return;
    world.querySelector<HTMLAnchorElement>(`[data-world-link="${state.product}"]`)?.click();
  };
  /** What the keyboard is on is pointed at, until it moves on. */
  let keyed = false;
  const focus = (event: FocusEvent) => {
    const target = event.type === "focusin" ? (event.target as Element | null) : null;
    const link = target?.closest?.<HTMLElement>("[data-world-link]");
    choose(link ? Number(link.dataset.worldLink) : -1);
    const pick = target?.matches?.(":focus-visible") ? target.closest(PICKS) : null;
    if (pick || keyed) on.target(pick);
    keyed = !!pick;
    on.wake();
  };
  /** A list of them takes the Tab key one press; the arrow keys go through it. */
  const key = (event: KeyboardEvent) => {
    const list = (event.target as Element | null)?.closest?.(".pick-out")?.closest<HTMLElement>("dl, ol");
    if (list) rove(list, event);
  };
  world.addEventListener("pointermove", move, { passive: true });
  world.addEventListener("pointerdown", down, { passive: true });
  world.addEventListener("pointerup", up, { passive: true });
  world.addEventListener("pointercancel", cancel);
  world.addEventListener("pointerleave", leave);
  world.addEventListener("click", click);
  world.addEventListener("focusin", focus);
  world.addEventListener("focusout", focus);
  world.addEventListener("keydown", key);

  return {
    state,
    /** The page has moved under it. */
    scrolled() {
      if (state.day < 0 && !state.globe) return;
      at.inside = false;
      find();
    },
    dispose() {
      world.style.cursor = "";
      setCityRuns(false);
      world.removeEventListener("pointermove", move);
      world.removeEventListener("pointerdown", down);
      world.removeEventListener("pointerup", up);
      world.removeEventListener("pointercancel", cancel);
      world.removeEventListener("pointerleave", leave);
      world.removeEventListener("click", click);
      world.removeEventListener("focusin", focus);
      world.removeEventListener("focusout", focus);
      world.removeEventListener("keydown", key);
    },
  };
}
