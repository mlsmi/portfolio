"use client";

import { useEffect, useRef, useState } from "react";

/** Where the three stand side by side in a row to swipe, their names over it say which one is shown. */
export function TrioTabs({ names }: { names: string[] }) {
  const root = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState(0);

  const row = () => root.current?.parentElement?.querySelector<HTMLElement>("[data-row]") ?? null;
  useEffect(() => {
    const el = row();
    if (!el) return;
    // The one that stands at the row's start; at its end, the last.
    const read = () => {
      const [first, second] = Array.from(el.children) as HTMLElement[];
      const step = second ? second.offsetLeft - first.offsetLeft : 0;
      const end = el.scrollWidth - el.clientWidth;
      if (step <= 0 || end <= 0) return;
      setAt(el.scrollLeft > end - 8 ? el.children.length - 1 : Math.round(el.scrollLeft / step));
    };
    el.addEventListener("scroll", read, { passive: true });
    return () => el.removeEventListener("scroll", read);
  }, []);

  const go = (i: number) => {
    const el = row();
    const item = el?.children[i] as HTMLElement | undefined;
    if (!el || !item) return;
    el.scrollTo({ left: item.offsetLeft - parseFloat(getComputedStyle(el).paddingLeft), behavior: "smooth" });
  };

  return (
    <div ref={root} data-world-dry role="group" aria-label="Show one directory" className="trio-tabs">
      {names.map((name, i) => (
        <button key={name} type="button" aria-pressed={at === i} onClick={() => go(i)}>
          {name}
        </button>
      ))}
    </div>
  );
}
