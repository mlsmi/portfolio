import { FAR } from "@/lib/skyline/dolly";

import type { Plan } from "./scenes";

/** What a stop with two views says with the second of them, and how far through its hold all of that has come in (app/styles/stop.css). */
const SECOND = { words: "[data-acts] :is(.stop-lead, .metrics, .stop-artefact)", from: 0.8 };

/**
 * How links and the Tab key get around in a page whose sections hold: to
 * the whole of a section and to what is in it, without gliding through all
 * that lies between. `now` is the route, where the page is on it, and how
 * high the window is.
 */
export function travelling(world: HTMLElement, still: boolean, now: () => { route: Plan | null; y: number; height: number }) {
  const root = document.documentElement;

  // Tabbing to something goes all the way to its section: half way
  // there, two of them share the window. Under a strip it goes at least as
  // far as the camera needs to turn to it, and its words to light up: at
  // once, for this calls off the glide on which the browser brings it in.
  // Where a section has two views it goes to the one that it belongs to.
  const onFocus = ({ target }: FocusEvent) =>
    requestAnimationFrame(() => {
      const el = target as HTMLElement;
      const { route, y, height } = now();
      const scene = route?.scenes.find((s) => (s.holds || s.strip) && s.el.contains(el));
      const pin = scene?.el.querySelector("[data-pin]");
      if (!scene || !pin?.contains(el) || !el.matches(":focus-visible")) return;
      const box = el.getBoundingClientRect();
      const low = box.bottom - pin.getBoundingClientRect().top + 24 - height;
      const seen = y + Math.min(box.top - 24 - (route?.strip?.foot ?? 0), Math.max(0, box.bottom + 24 - height));
      const into = Math.max(Math.min(scene.over, Math.max(0, low)), el.closest(SECOND.words) ? SECOND.from * (scene.leave - scene.enter) : 0);
      const goal = scene.strip ? Math.max(seen, scene.enter + 1) : Math.min(scene.leave, Math.max(y, scene.enter + into));
      if (Math.abs(goal - y) > 1) window.scrollTo({ top: window.scrollY + goal - y, behavior: "instant" });
    });
  // Nor does the page glide to what is tabbed to: on a busy machine that
  // glide sets off after onFocus has gone to the right place, and leaves it.
  const onTab = ({ key }: KeyboardEvent) => {
    if (key !== "Tab") return;
    root.style.scrollBehavior = "auto";
    requestAnimationFrame(() => root.style.removeProperty("scroll-behavior"));
  };
  // A link to somewhere far off does not glide through all that lies between
  // (scroll-behavior in app/globals.css), but for the one that says so. And
  // one that is followed while the page still glides to another place is
  // lost on browsers: so it is asked for once more.
  const onLink = ({ target, button, metaKey, ctrlKey, shiftKey, altKey }: MouseEvent) => {
    const link = (target as Element | null)?.closest?.<HTMLAnchorElement>("a[href^='#']");
    const to = link && document.getElementById(link.hash.slice(1));
    if (!to || button || metaKey || ctrlKey || shiftKey || altKey) return;
    if (!link.dataset.glide && Math.abs(to.getBoundingClientRect().top) > window.innerHeight * FAR) root.style.scrollBehavior = "auto";
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        to.scrollIntoView();
        root.style.removeProperty("scroll-behavior");
      }),
    );
  };

  if (!still) world.addEventListener("focusin", onFocus);
  document.addEventListener("keydown", onTab, true);
  document.addEventListener("click", onLink, true);
  return () => {
    world.removeEventListener("focusin", onFocus);
    document.removeEventListener("keydown", onTab, true);
    document.removeEventListener("click", onLink, true);
  };
}
