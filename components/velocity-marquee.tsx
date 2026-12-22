"use client";

import { useEffect, useRef } from "react";

/** Resting drift in px per second. */
const BASE_SPEED = 46;
/** Copies per row: enough to cover any viewport while one copy wraps. */
const COPIES = 3;

/**
 * Scroll Based Velocity, adapted from Magic UI
 * (magicui.design/docs/components/scroll-based-velocity) without
 * `motion`: one oversized line of results that drifts, speeds up with
 * scroll velocity and follows the scroll direction.
 *
 * One rAF loop, running only while the band is on screen and the tab is
 * visible, writes the track's transform; it wraps after exactly one copy's
 * width, so it loops seamlessly. Decorative (every phrase is real copy
 * from elsewhere on the page), so the band is aria-hidden. Reduced motion:
 * the line stands still.
 */
export function VelocityMarquee({ items }: { items: string[] }) {
  const band = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = band.current;
    const track = root?.firstElementChild as HTMLElement | null;
    const copy = track?.firstElementChild as HTMLElement | null;
    if (!root || !track || !copy || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let width = copy.offsetWidth;
    let offset = 0;
    let frame = 0;
    let last = 0;
    let lastY = window.scrollY;
    let boost = 0;
    let heading = 1;
    let inView = false;

    const tick = (now: number) => {
      const dt = last ? Math.min(0.064, (now - last) / 1000) : 0;
      last = now;
      const y = window.scrollY;
      const velocity = dt > 0 ? (y - lastY) / dt : 0;
      lastY = y;
      if (Math.abs(velocity) > 30) heading = velocity > 0 ? 1 : -1;
      const target = Math.min(6, (Math.abs(velocity) / 1000) * 5);
      boost += (target - boost) * Math.min(1, dt * 5);
      if (width) {
        offset = (((offset + heading * BASE_SPEED * (1 + boost) * dt) % width) + width) % width;
        track.style.transform = `translate3d(${(-offset).toFixed(2)}px, 0, 0)`;
      }
      frame = requestAnimationFrame(tick);
    };
    const sync = () => {
      cancelAnimationFrame(frame);
      last = 0;
      lastY = window.scrollY;
      if (inView && document.visibilityState === "visible") frame = requestAnimationFrame(tick);
    };

    const resize = new ResizeObserver(() => {
      width = copy.offsetWidth;
    });
    resize.observe(copy);
    const view = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      sync();
    });
    view.observe(root);
    document.addEventListener("visibilitychange", sync);

    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      view.disconnect();
      document.removeEventListener("visibilitychange", sync);
    };
  }, []);

  return (
    <div ref={band} aria-hidden className="vm select-none">
      <div className="vm-track">
        {Array.from({ length: COPIES }, (_, c) => (
          <div key={c} className="vm-copy display">
            {items.map((item) => (
              <span key={item} className="flex items-center">
                <span className="vm-item">{item}</span>
                <span className="vm-sep" />
              </span>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
