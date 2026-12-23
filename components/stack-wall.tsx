"use client";

import { type ReactNode, useEffect, useRef, useState } from "react";

import { motionPaused, onMotionChange, pace } from "@/lib/motion";
import type { Tool } from "@/lib/stack";

type Entry = { slug: string; name: string; stack: string[] };
/** A tool, or one of the products, by its place in the list. */
type Choice = { tool: number } | { product: number };

/** How long the wall stays on one tool before it shows the next. */
const EVERY = 3600;

const same = (a: Choice | null, b: Choice) => JSON.stringify(a) === JSON.stringify(b);

/**
 * What the products run on, one row for each number of them, over the
 * screens it lights: a tool shows the products it is behind and what it
 * does in one, a product what it runs on, lit on the wall or named beside it
 * (data-world-only, read by components/skyline). The wall goes through the
 * tools by itself until somebody picks one.
 */
export function StackWall({ tools, products }: { tools: Tool[]; products: Entry[] }) {
  const root = useRef<HTMLDivElement>(null);
  const [tour, setTour] = useState<number | null>(null);
  const [picked, setPicked] = useState<Choice | null>(null);
  const [peek, setPeek] = useState<Choice | null>(null);
  /** Whoever has picked something once is not shown around again. */
  const [own, setOwn] = useState(false);
  const waits = own || peek !== null;

  useEffect(() => {
    const el = root.current;
    if (!el || waits) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    let timer = 0;
    let visible = false;
    const next = () => setTour((at) => (at === null ? 0 : (at + 1) % tools.length));
    const wake = () => {
      window.clearInterval(timer);
      if (visible && !still.matches && !motionPaused() && pace() === 1) timer = window.setInterval(next, EVERY);
    };
    const seen = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      wake();
    });
    seen.observe(el);
    const off = onMotionChange(wake);
    return () => {
      window.clearInterval(timer);
      seen.disconnect();
      off();
    };
  }, [waits, tools.length]);

  const shown: Choice | null = peek ?? picked ?? (own || tour === null ? null : { tool: tour });
  const tool = shown && "tool" in shown ? tools[shown.tool] : null;
  const product = shown && "product" in shown ? products[shown.product] : null;
  const only = tool ? tool.in : shown && "product" in shown ? [shown.product] : [];
  /** What the picked product runs on that has no place on the wall. */
  const besides = product ? product.stack.filter((name) => !tools.some((t) => t.name === name)) : [];

  const pick = (choice: Choice) => {
    setOwn(true);
    setPicked(same(picked, choice) ? null : choice);
  };
  /** Shows a choice for as long as the mouse or the keyboard is on it. */
  const over = (choice: Choice) => ({
    "aria-pressed": same(picked, choice),
    onClick: () => pick(choice),
    onPointerEnter: (e: React.PointerEvent) => {
      if (e.pointerType === "mouse") setPeek(choice);
    },
    onPointerLeave: () => setPeek(null),
    onFocus: (e: React.FocusEvent) => {
      if (e.target.matches(":focus-visible")) setPeek(choice);
    },
    onBlur: () => setPeek(null),
  });

  const tiers = [...new Set(tools.map((t) => t.in.length))];

  return (
    <div ref={root} data-world-only={only.join(",")} className="stack-body">
      <div className="wall beat-copy front">
        {tiers.map((count, tier) => (
          <div key={count} data-tier={tier} className="tier display">
            <p>
              <span className="sr-only">In </span>
              {count}
              <span className="sr-only"> of the {products.length}:</span>
            </p>
            <ul>
              {tools.map((t, i) =>
                t.in.length === count ? (
                  <li key={t.name}>
                    <button
                      type="button"
                      data-on={product ? product.stack.includes(t.name) : tool ? t === tool : undefined}
                      {...over({ tool: i })}
                    >
                      {t.name}
                    </button>
                  </li>
                ) : null,
              )}
            </ul>
          </div>
        ))}
      </div>
      <div data-world-dry="over" aria-live={own ? "polite" : "off"} className="wall-says beat-copy front">
        {tool ? (
          <Says name={tool.name} much={`${tool.in.length} of the ${products.length}`}>
            {tool.does}
          </Says>
        ) : product ? (
          <Says name={product.name} much={`${product.stack.length} tools`}>
            <span className="sr-only">{product.stack.join(", ")}</span>
            <span aria-hidden>
              The {product.stack.length - besides.length} lit, and {besides.join(", ")}.
            </span>
          </Says>
        ) : (
          <Says name="Pick a tool" much="or a product">
            One lights the screens it is behind, the other what it runs on.
          </Says>
        )}
      </div>
      <div aria-hidden data-world-stage className="stack-stage" />
      <div role="group" aria-label="Show what one product runs on" className="stack-products beat-copy front">
        {products.map((p, i) => (
          <button key={p.slug} type="button" data-world-under={i} data-on={only.includes(i)} {...over({ product: i })}>
            {p.name}
          </button>
        ))}
      </div>
    </div>
  );
}

function Says({ name, much, children }: { name: string; much?: string; children: ReactNode }) {
  return (
    <>
      <p className="says-name">
        <b>{name}</b> {much ? <span className="display">{much}</span> : null}
      </p>
      <p>{children}</p>
    </>
  );
}
