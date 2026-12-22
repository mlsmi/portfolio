"use client";

import { useEffect, useRef } from "react";

/** Archivo's width axis, as subset in app/fonts/archivo-display.woff2. */
const REST = 70;
const MIN = 62;
const MAX = 118;

/**
 * The hero name, set edge to edge in condensed Archivo. Letters near the
 * pointer widen along the font's width axis while the rest give way, so
 * each line always keeps its exact measure (no reflow around it).
 *
 * The letters are plain inline spans, so the name reads once, as text, for
 * crawlers and screen readers. Mouse and pen only; still with reduced
 * motion.
 */
export function HeroName({ text }: { text: string }) {
  const root = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = root.current;
    const area = el?.closest<HTMLElement>("section");
    if (!el || !area) return;
    if (!window.matchMedia("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)").matches) return;

    const letters = Array.from(el.querySelectorAll<HTMLElement>("[data-k]"));
    const widths = letters.map(() => REST);
    const goals = letters.map(() => REST);
    // Advance per unit of the width axis, measured once per size.
    let gain: number[] = [];
    let frame = 0;

    const measure = () => {
      const at = (w: number) => {
        letters.forEach((l) => l.style.setProperty("--w", String(w)));
        return letters.map((l) => l.getBoundingClientRect().width);
      };
      const wide = at(100);
      const slim = at(MIN);
      gain = wide.map((w, i) => Math.max(0.01, (w - slim[i]) / (100 - MIN)));
      letters.forEach((l, i) => l.style.setProperty("--w", widths[i].toFixed(1)));
    };

    const aim = (x: number, y: number) => {
      const box = el.getBoundingClientRect();
      const reach = box.width * 0.14;
      const dy = Math.max(0, box.top - y, y - box.bottom) / (box.height * 0.6);
      const pull = Math.exp(-dy * dy * 2.5);
      const want = letters.map((l) => {
        const r = l.getBoundingClientRect();
        const dx = (r.left + r.width / 2 - x) / reach;
        return REST + (MAX - REST) * Math.exp(-dx * dx) * pull;
      });
      // Pay for the widened letters with the others, down to the font's
      // narrowest; whatever cannot be paid for scales the swell back.
      const spare = gain.reduce((n, g) => n + g * (REST - MIN), 0);
      const spent = gain.reduce((n, g, i) => n + g * (want[i] - REST), 0);
      const scale = spent > spare ? spare / spent : 1;
      const cut = spent > 0 ? (spent * scale) / spare : 0;
      want.forEach((w, i) => {
        goals[i] = REST + (w - REST) * scale - (REST - MIN) * cut;
      });
      run();
    };

    const tick = () => {
      let moving = false;
      letters.forEach((letter, i) => {
        const delta = goals[i] - widths[i];
        if (Math.abs(delta) < 0.05) return;
        moving = true;
        widths[i] += delta * 0.14;
        letter.style.setProperty("--w", widths[i].toFixed(2));
      });
      frame = moving ? requestAnimationFrame(tick) : 0;
    };
    const run = () => {
      if (!frame) frame = requestAnimationFrame(tick);
    };

    const onMove = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      if (gain.length === 0) measure();
      aim(event.clientX, event.clientY);
    };
    const onLeave = () => {
      goals.fill(REST);
      run();
    };
    const onResize = () => {
      gain = [];
    };
    area.addEventListener("pointermove", onMove, { passive: true });
    area.addEventListener("pointerleave", onLeave);
    window.addEventListener("resize", onResize);
    return () => {
      cancelAnimationFrame(frame);
      area.removeEventListener("pointermove", onMove);
      area.removeEventListener("pointerleave", onLeave);
      window.removeEventListener("resize", onResize);
    };
  }, []);

  return (
    <span ref={root} className="name-type">
      {text.split(" ").map((word, w) => (
        <span key={w}>
          {w > 0 ? " " : null}
          <span className="name-word" data-word={word}>
            {[...word].map((letter, i) => (
              <span key={i} data-k>
                {letter}
              </span>
            ))}
          </span>
        </span>
      ))}
    </span>
  );
}
