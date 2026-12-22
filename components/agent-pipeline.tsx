"use client";

import { useEffect, useRef } from "react";

type Point = { x: number; y: number };
type Unit = { lane: number; out: number; at: number; speed: number; back: boolean; stopAt: number };

const CYAN = "103, 224, 244";
const SLATE = "148, 163, 184";
const UNITS = 34;
/** Share of the work each gate sends back. */
const REWORK = 0.13;

/**
 * How the agent fleet is run, as moving traffic: work leaves each tool,
 * passes the four gates or is sent back to be redone, meets in one pair of
 * hands and lands in a product.
 *
 * The labels are ordinary markup laid out by CSS (side by side on wide
 * screens, top to bottom on narrow ones); the canvas behind them reads
 * their positions and draws the lines and the work. It runs only while on
 * screen; with reduced motion just the lines are drawn. The canvas is
 * illustrative, the lists carry the content.
 */
export function AgentPipeline({
  tools,
  gates,
  hub,
  products,
}: {
  tools: string[];
  gates: string[];
  hub: string;
  products: string[];
}) {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = root.current;
    const canvas = el?.querySelector("canvas");
    const ctx = canvas?.getContext("2d");
    if (!el || !canvas || !ctx) return;
    const all = (name: string) => Array.from(el.querySelectorAll<HTMLElement>(`[data-pipe="${name}"]`));
    const toolEls = all("tool");
    const gateEls = all("gate");
    const hubEl = all("hub")[0];
    const productEls = all("product");
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let width = 0;
    let height = 0;
    let paths: Point[][][] = []; // [lane][product] -> polyline
    let lengths: number[][] = [];
    let gateAt: number[][] = []; // [lane][gate] -> distance along the path
    let gateLines: Array<[Point, Point]> = [];
    const gateHit = gates.map(() => 0);
    const hits = products.map(() => 0);

    const curve = (a: Point, b: Point, vertical: boolean, steps = 22): Point[] => {
      const m = vertical ? (a.y + b.y) / 2 : (a.x + b.x) / 2;
      const c1 = vertical ? { x: a.x, y: m } : { x: m, y: a.y };
      const c2 = vertical ? { x: b.x, y: m } : { x: m, y: b.y };
      return Array.from({ length: steps + 1 }, (_, i) => {
        const t = i / steps;
        const u = 1 - t;
        const f = (k: "x" | "y") => u * u * u * a[k] + 3 * u * u * t * c1[k] + 3 * u * t * t * c2[k] + t * t * t * b[k];
        return { x: f("x"), y: f("y") };
      });
    };
    const measure = (line: Point[]) => {
      let sum = 0;
      for (let i = 1; i < line.length; i++) sum += Math.hypot(line[i].x - line[i - 1].x, line[i].y - line[i - 1].y);
      return sum;
    };

    const layout = () => {
      const box = el.getBoundingClientRect();
      width = box.width;
      height = box.height;
      const ratio = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      const vertical = getComputedStyle(el).getPropertyValue("--pipe").trim() === "vertical";
      const rect = (node: HTMLElement) => {
        const r = node.getBoundingClientRect();
        return { l: r.left - box.left, r: r.right - box.left, t: r.top - box.top, b: r.bottom - box.top };
      };
      const h = rect(hubEl);
      const hubIn = vertical ? { x: (h.l + h.r) / 2, y: h.t } : { x: h.l, y: (h.t + h.b) / 2 };
      const hubOut = vertical ? { x: hubIn.x, y: h.b } : { x: h.r, y: hubIn.y };
      const g = gateEls.map(rect);
      const first = g[0];
      const last = g[g.length - 1];
      gateLines = g.map((r) =>
        vertical ? [{ x: r.l, y: r.b }, { x: r.r, y: r.b }] : [{ x: (r.l + r.r) / 2, y: r.b + 10 }, { x: (r.l + r.r) / 2, y: height - 8 }],
      );
      paths = toolEls.map((node, i) => {
        const r = rect(node);
        const k = (i + 0.5) / toolEls.length;
        const start = vertical ? { x: (r.l + r.r) / 2, y: r.b } : { x: r.r, y: (r.t + r.b) / 2 };
        const lane = vertical ? first.l + (first.r - first.l) * (0.36 + 0.6 * k) : first.b + 34 + (height - first.b - 68) * k;
        const enter = vertical ? { x: lane, y: first.b - 14 } : { x: (first.l + first.r) / 2 - 26, y: lane };
        const leave = vertical ? { x: lane, y: last.b + 14 } : { x: (last.l + last.r) / 2 + 26, y: lane };
        const trunk = [...curve(start, enter, vertical), leave, ...curve(leave, hubIn, vertical).slice(1), hubOut];
        return productEls.map((product) => {
          const p = rect(product);
          const end = vertical ? { x: (p.l + p.r) / 2, y: p.t } : { x: p.l, y: (p.t + p.b) / 2 };
          return [...trunk, ...curve(hubOut, end, vertical).slice(1)];
        });
      });
      lengths = paths.map((lane) => lane.map(measure));
      gateAt = paths.map((lane) => {
        const line = lane[0];
        const lead = measure(line.slice(0, 23));
        return gateLines.map(([a]) => lead + (vertical ? a.y - line[22].y : a.x - line[22].x));
      });
    };

    const at = (line: Point[], d: number): Point => {
      let left = d;
      for (let i = 1; i < line.length; i++) {
        const a = line[i - 1];
        const b = line[i];
        const len = Math.hypot(b.x - a.x, b.y - a.y);
        if (left <= len) return { x: a.x + ((b.x - a.x) * left) / (len || 1), y: a.y + ((b.y - a.y) * left) / (len || 1) };
        left -= len;
      }
      return line[line.length - 1];
    };

    const spawn = (lane: number, at = 0): Unit => ({
      lane,
      out: Math.floor(Math.random() * products.length),
      at,
      speed: 105 + Math.random() * 65,
      back: false,
      stopAt: gates.findIndex(() => Math.random() < REWORK),
    });
    let units: Unit[] = [];

    const lines = () => {
      ctx.clearRect(0, 0, width, height);
      ctx.lineWidth = 1;
      ctx.strokeStyle = `rgba(${SLATE}, 0.2)`;
      ctx.beginPath();
      const trace = (line: Point[]) => line.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
      paths.forEach((lane, i) => trace(i === 0 ? lane[0] : lane[0].slice(0, 46)));
      paths[0]?.slice(1).forEach((line) => trace(line.slice(46)));
      ctx.stroke();
      gateLines.forEach(([a, b], i) => {
        ctx.strokeStyle = `rgba(${CYAN}, ${0.35 + gateHit[i] * 0.65})`;
        ctx.lineWidth = 1 + gateHit[i] * 1.5;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      });
    };

    let raf = 0;
    let last = 0;
    const tick = (now: number) => {
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      gateHit.forEach((v, i) => (gateHit[i] = Math.max(0, v - dt * 3)));
      hits.forEach((v, i) => {
        if (v <= 0) return;
        hits[i] = Math.max(0, v - dt * 1.4);
        productEls[i].style.setProperty("--hit", hits[i].toFixed(2));
      });
      lines();
      units.forEach((unit, i) => {
        const line = paths[unit.lane][unit.out];
        const before = unit.at;
        unit.at += unit.speed * dt * (unit.back ? -1.25 : 1);
        if (!unit.back) {
          gateAt[unit.lane].forEach((d, k) => {
            if (before < d && unit.at >= d) {
              if (unit.stopAt === k) {
                unit.back = true;
                unit.at = d - 4;
              } else gateHit[k] = Math.min(1, gateHit[k] + 0.5);
            }
          });
        } else if (unit.at <= 0) {
          units[i] = spawn(unit.lane);
          return;
        }
        if (unit.at >= lengths[unit.lane][unit.out]) {
          hits[unit.out] = 1;
          units[i] = spawn(Math.floor(Math.random() * tools.length));
          return;
        }
        const p = at(line, unit.at);
        if (unit.back) {
          ctx.strokeStyle = `rgba(${SLATE}, 0.75)`;
          ctx.lineWidth = 1;
          ctx.strokeRect(p.x - 3, p.y - 3, 6, 6);
        } else {
          for (let k = 5; k > 0; k--) {
            const q = at(line, Math.max(0, unit.at - k * 5));
            ctx.fillStyle = `rgba(${CYAN}, ${0.32 - k * 0.055})`;
            ctx.fillRect(q.x - 2.5, q.y - 2.5, 5, 5);
          }
          ctx.fillStyle = `rgba(${CYAN}, 0.16)`;
          ctx.fillRect(p.x - 7, p.y - 7, 14, 14);
          ctx.fillStyle = "#dff9ff";
          ctx.fillRect(p.x - 3, p.y - 3, 6, 6);
        }
      });
      raf = requestAnimationFrame(tick);
    };

    layout();
    lines();
    const resize = new ResizeObserver(() => {
      layout();
      lines();
    });
    resize.observe(el);
    if (still) return () => resize.disconnect();

    units = Array.from({ length: UNITS }, (_, i) => {
      const unit = spawn(i % tools.length);
      unit.at = Math.random() * lengths[unit.lane][unit.out];
      // Already past a gate: it must have cleared it.
      if (unit.stopAt >= 0 && unit.at > gateAt[unit.lane][unit.stopAt]) unit.stopAt = -1;
      return unit;
    });
    const view = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(raf);
      last = 0;
      if (entry.isIntersecting) raf = requestAnimationFrame(tick);
    });
    view.observe(el);
    return () => {
      cancelAnimationFrame(raf);
      resize.disconnect();
      view.disconnect();
    };
  }, [tools, gates, products]);

  return (
    <div
      ref={root}
      className="relative [--pipe:vertical] lg:grid lg:grid-cols-[auto_minmax(0,1fr)_auto_auto] lg:items-stretch lg:gap-x-20 lg:[--pipe:horizontal] xl:gap-x-28"
    >
      <canvas aria-hidden className="pointer-events-none absolute inset-0 size-full" />
      <ul
        aria-label="AI tooling used daily"
        className="relative grid grid-cols-3 gap-2 lg:flex lg:flex-col lg:items-end lg:justify-between lg:gap-4 lg:py-10"
      >
        {tools.map((tool) => (
          <li key={tool} data-pipe="tool" className="pipe-node text-center text-ink max-sm:px-1 max-sm:text-xs">
            {tool}
          </li>
        ))}
      </ul>
      <ul
        aria-label="Gates every change passes"
        className="relative my-14 flex flex-col gap-11 lg:my-0 lg:min-h-[27rem] lg:flex-row lg:items-start lg:justify-between lg:gap-0 lg:px-6"
      >
        {gates.map((gate) => (
          <li key={gate} data-pipe="gate" className="display pb-2 text-2xl text-ink lg:pb-0 lg:text-[2rem]">
            {gate}
          </li>
        ))}
      </ul>
      <div className="relative flex items-center justify-center max-lg:mb-14">
        <span
          data-pipe="hub"
          className="flex size-24 items-center justify-center border border-accent bg-raised font-mono text-base text-accent shadow-[0_0_70px_-12px_rgb(103_224_244/0.6)] lg:size-28"
        >
          {hub}
        </span>
      </div>
      <ul
        aria-label="Products it ships to"
        className="relative grid grid-cols-2 gap-2 lg:flex lg:flex-col lg:justify-between lg:gap-3 lg:py-4"
      >
        {products.map((product) => (
          <li key={product} data-pipe="product" className="pipe-node pipe-product text-ink max-sm:whitespace-normal max-sm:text-xs">
            {product}
          </li>
        ))}
      </ul>
    </div>
  );
}
