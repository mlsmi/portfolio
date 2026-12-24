"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";

import {
  CELL,
  type CalendarCell,
  LEFT_GUTTER,
  PITCH,
  type PackedDays,
  TOP_GUTTER,
  calendarCells,
  calendarHalves,
  longDate,
  shortDate,
  tipText,
  unpackDays,
  weekCount,
  weekLevels,
} from "@/lib/github/calendar";

/** Commits per day on one product's repository, trimmed to its first and last. */
export type ProductDays = { slug: string; name: string; from: string; counts: number[] };

type Tip = { x: number; y: number; text: string };

/**
 * Reads the calendar out: a count for the day under the pointer or a tap,
 * and for the keyboard and screen readers a slider that goes through the
 * days. Under it the same weeks by product, one row each, on the calendar's
 * own columns (on a phone just their names); pointing at a product or
 * picking it lights the days its repository took commits. The squares come
 * from the pointer's own position, so the SVG needs no element per day.
 */
export function CalendarReader({
  days: packed,
  products,
  legend,
  children,
}: {
  days: PackedDays;
  products: ProductDays[];
  legend: React.ReactNode;
  children: React.ReactNode;
}) {
  const root = useRef<HTMLDivElement>(null);
  const [tip, setTip] = useState<Tip | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [peek, setPeek] = useState<string | null>(null);
  /** The day the slider stands on, or null before it has moved. */
  const [day, setDay] = useState<number | null>(null);
  const at = useRef(-1);

  const { cells, halves, commits, rows } = useMemo(() => {
    const days = unpackDays(packed);
    const list = calendarCells(days);
    const byDate = new Map(list.map((c, i) => [c.date, i]));
    const levels = weekLevels(list, products);
    return {
      cells: list,
      halves: calendarHalves(weekCount(list)),
      rows: products
        .map((p, i) => ({
          ...p,
          paths: [0, 1, 2, 3, 4].map((level) =>
            [...levels[i]].flatMap(([week, l]) => (l === level ? [`M${LEFT_GUTTER + week * PITCH} 0h${CELL}v${CELL}h-${CELL}z`] : [])).join(""),
          ),
        }))
        .sort((a, b) => a.from.localeCompare(b.from)),
      commits: new Map(
        products.map((p) => {
          const counts = new Map<number, number>();
          const start = Date.parse(`${p.from}T00:00:00Z`);
          p.counts.forEach((n, i) => {
            const day = byDate.get(new Date(start + i * 86_400_000).toISOString().slice(0, 10));
            if (n > 0 && day !== undefined) counts.set(day, n);
          });
          return [p.slug, counts];
        }),
      ),
    };
  }, [packed, products]);

  const chosen = peek ?? picked;
  const product = products.find((p) => p.slug === chosen) ?? null;
  const lit = chosen ? commits.get(chosen) : undefined;
  const width = halves[0].width + halves[1].width;

  const svgs = () => Array.from(root.current?.querySelectorAll<SVGSVGElement>("svg[data-world-calendar]") ?? []);

  // Light the picked product's days on the server-rendered squares.
  useEffect(() => {
    svgs().forEach((svg, h) => {
      const half = halves[h];
      let d = "";
      lit?.forEach((_, i) => {
        const cell = cells[i];
        if (cell.week >= half.first && cell.week < half.first + half.weeks) {
          d += `M${half.gutter + (cell.week - half.first) * PITCH} ${TOP_GUTTER + cell.row * PITCH}h${CELL}v${CELL}h-${CELL}z`;
        }
      });
      svg.querySelector("[data-calendar-lit]")?.setAttribute("d", d);
    });
  }, [lit, cells, halves]);

  const textOf = (index: number) => {
    if (!product) return tipText(cells[index]);
    const n = lit?.get(index);
    return `${n ? `${n.toLocaleString("en-US")} ${n === 1 ? "commit" : "commits"}` : "No commits"} on ${longDate(cells[index].date)}`;
  };

  const show = (index: number) => {
    const cell: CalendarCell | undefined = cells[index];
    at.current = cell ? index : -1;
    svgs().forEach((svg, h) => {
      const half = halves[h];
      const mark = svg.querySelector("[data-calendar-mark]");
      const inside = cell && cell.week >= half.first && cell.week < half.first + half.weeks;
      mark?.setAttribute("visibility", inside ? "visible" : "hidden");
      if (!inside || !mark) return;
      mark.setAttribute("x", String(half.gutter + (cell.week - half.first) * PITCH));
      mark.setAttribute("y", String(TOP_GUTTER + cell.row * PITCH));
      const box = mark.getBoundingClientRect();
      setTip({ x: box.left + box.width / 2, y: box.top - 8, text: textOf(index) });
    });
    if (!cell) setTip(null);
  };

  /** Centred over its square, but never past the window's edge. */
  const settle = (el: HTMLDivElement | null) => {
    if (!el || !tip) return;
    const half = el.offsetWidth / 2 + 8;
    el.style.left = `${Math.max(half, Math.min(tip.x, document.documentElement.clientWidth - half))}px`;
  };

  const last = cells.length - 1;
  const read = (index: number) => {
    if (!cells[index]) return;
    setDay(index);
    show(index);
  };

  const under = (event: React.PointerEvent): number => {
    const list = svgs();
    for (let h = 0; h < list.length; h++) {
      const box = list[h].getBoundingClientRect();
      if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) continue;
      const scale = halves[h].width / box.width;
      const week = Math.floor(((event.clientX - box.left) * scale - halves[h].gutter) / PITCH);
      const row = Math.floor(((event.clientY - box.top) * scale - TOP_GUTTER) / PITCH);
      if (week < 0 || row < 0 || row > 6 || week >= halves[h].weeks) return -1;
      const index = (halves[h].first + week) * 7 + row - cells[0].row;
      return cells[index] ? index : -1;
    }
    return -1;
  };

  useEffect(() => {
    if (!tip) return;
    const hide = () => {
      show(-1);
    };
    const hideOutside = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) hide();
    };
    window.addEventListener("scroll", hide, { passive: true, once: true });
    document.addEventListener("pointerdown", hideOutside);
    return () => {
      window.removeEventListener("scroll", hide);
      document.removeEventListener("pointerdown", hideOutside);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `show` only closes over data that never changes with the tip
  }, [tip]);

  return (
    <div>
      <div
        ref={root}
        data-picked={product ? "true" : undefined}
        className="calendar-reader"
        onPointerMove={(e) => {
          if (e.pointerType === "touch") return;
          const index = under(e);
          if (index !== at.current) show(index);
        }}
        onPointerLeave={(e) => {
          if (e.pointerType !== "touch") show(-1);
        }}
        onPointerDown={(e) => {
          if (e.pointerType === "touch") show(under(e));
        }}
        onContextMenu={(e) => e.preventDefault()}
      >
        {children}
        <input
          type="range"
          className="calendar-keys"
          aria-label="Read one day. Left and right go by week, up and down by day."
          aria-valuetext={textOf(day ?? last)}
          min={0}
          max={last}
          value={day ?? last}
          onChange={(e) => read(Number(e.target.value))}
          onFocus={() => read(day ?? last)}
          onBlur={() => show(-1)}
          onKeyDown={(e) => {
            const step = { ArrowLeft: -7, ArrowRight: 7, ArrowUp: -1, ArrowDown: 1 }[e.key];
            if (step === undefined) return;
            e.preventDefault();
            read((day ?? last) + step);
          }}
        />
      </div>
      <div className="calendar-tools calendar-label" style={{ "--gutter-share": (LEFT_GUTTER / width).toFixed(4) } as React.CSSProperties}>
        <div className="picks" role="group" aria-label="Light the days one product took commits" data-any={product ? "true" : undefined}>
          {rows.map((p) => (
            <button
              key={p.slug}
              type="button"
              aria-pressed={p.slug === picked}
              data-on={p.slug === chosen}
              onClick={() => setPicked(p.slug === picked ? null : p.slug)}
              onPointerEnter={(e) => e.pointerType === "mouse" && setPeek(p.slug)}
              onPointerLeave={() => setPeek(null)}
              className="chip pick"
            >
              <span>{p.name}</span>
              <svg aria-hidden viewBox={`0 0 ${width} ${CELL}`} shapeRendering="crispEdges">
                {p.paths.map((d, level) => (
                  <path key={level} d={d} fill={`var(--heat-${level})`} />
                ))}
              </svg>
            </button>
          ))}
        </div>
        <p aria-live="polite" data-idle={!product} className="calendar-line">
          {product && lit ? (
            <>
              {product.name} took commits on <b>{lit.size} days</b> since {shortDate(product.from)}
            </>
          ) : (
            <>
              <span className="picks-hint">The same weeks, product by product. </span>
              <span className="picks-ask">Pick a product to light its days</span>
            </>
          )}
        </p>
        {legend}
      </div>
      {tip
        ? createPortal(
            <div ref={settle} aria-hidden className="calendar-tip" style={{ top: tip.y }}>
              {tip.text}
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}
