"use client";

import { useEffect, useRef, useState } from "react";

/**
 * The names of the three, and which of them is shown. They stand side by
 * side in a row to swipe, or take turns while their section holds: that
 * one has --steps (app/styles/trio.css).
 */
export function TrioTabs({ items }: { items: Array<{ slug: string; name: string }> }) {
  const root = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState(0);

  const parts = () => {
    const section = root.current?.closest<HTMLElement>("[data-beat]");
    const row = section?.querySelector<HTMLElement>("[data-row]");
    if (!section || !row) return null;
    const { top, bottom, height } = section.getBoundingClientRect();
    const turns = getComputedStyle(section).getPropertyValue("--steps").trim() !== "";
    return { row, turns, top, holds: height - window.innerHeight, seen: top < window.innerHeight && bottom > 0 };
  };

  const go = (i: number, behavior: ScrollBehavior = "smooth") => {
    const all = parts();
    if (!all) return;
    const { row, turns, top, holds } = all;
    if (turns) {
      window.scrollTo({ top: window.scrollY + top + (holds * (i + 0.5)) / items.length, behavior });
      return;
    }
    const item = row.children[i] as HTMLElement | undefined;
    if (item) row.scrollTo({ left: item.offsetLeft - parseFloat(getComputedStyle(row).paddingLeft), behavior });
  };

  // A link to one of them (#airdropstop) finds the section, but not its turn.
  useEffect(() => {
    const named = (hash: string) => items.findIndex(({ slug }) => `#${slug}` === hash);
    const follow = ({ target }: MouseEvent) => {
      const i = named((target as Element | null)?.closest?.("a")?.getAttribute("href") ?? "");
      if (i >= 0) requestAnimationFrame(() => go(i));
    };
    const moved = () => {
      const i = named(location.hash);
      if (i >= 0) requestAnimationFrame(() => go(i, "instant"));
    };
    // The browser goes there on its own while the page loads, unless it brings back an old place on it.
    const arrived = () => requestAnimationFrame(() => parts()?.seen && moved());
    if (document.readyState === "complete") arrived();
    else window.addEventListener("load", arrived, { once: true });
    document.addEventListener("click", follow);
    window.addEventListener("popstate", moved);
    return () => {
      window.removeEventListener("load", arrived);
      document.removeEventListener("click", follow);
      window.removeEventListener("popstate", moved);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the three never change
  }, []);

  useEffect(() => {
    const read = () => {
      const all = parts();
      if (!all) return;
      const { row, turns, top, holds } = all;
      if (turns) {
        if (holds > 0) setAt(Math.min(items.length - 1, Math.max(0, Math.floor((-top / holds) * items.length))));
        return;
      }
      // The one that stands at the row's start; at its end, the last.
      const [first, second] = Array.from(row.children) as HTMLElement[];
      const step = second ? second.offsetLeft - first.offsetLeft : 0;
      const end = row.scrollWidth - row.clientWidth;
      if (step <= 0 || end <= 0) return;
      setAt(row.scrollLeft > end - 8 ? row.children.length - 1 : Math.round(row.scrollLeft / step));
    };
    const all = parts();
    const seen = new IntersectionObserver(([entry]) => {
      window.removeEventListener("scroll", read);
      if (!entry.isIntersecting) return;
      read();
      window.addEventListener("scroll", read, { passive: true });
    });
    if (root.current) seen.observe(root.current);
    all?.row.addEventListener("scroll", read, { passive: true });
    return () => {
      seen.disconnect();
      window.removeEventListener("scroll", read);
      all?.row.removeEventListener("scroll", read);
    };
  }, [items.length]);

  return (
    <div ref={root} data-world-dry role="group" aria-label="Show one directory" className="trio-tabs beat-copy front">
      {items.map(({ slug, name }, i) => (
        <button key={slug} type="button" aria-pressed={at === i} onClick={() => go(i)}>
          {name}
        </button>
      ))}
    </div>
  );
}
