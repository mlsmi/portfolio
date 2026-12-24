"use client";

import { type CSSProperties, type ReactNode, useEffect, useRef, useState } from "react";

import { motionPaused, onMotionChange, pace } from "@/lib/motion";
import { rove } from "@/lib/roving";
import type { Tool } from "@/lib/stack";

type Entry = { slug: string; name: string; stack: string[] };
/** A tool, or one of the products, by its place in the list. */
type Choice = { tool: number } | { product: number };

/** How long the wall stays on one tool before it shows the next. */
const EVERY = 3600;

const same = (a: Choice | null, b: Choice) => JSON.stringify(a) === JSON.stringify(b);

/** What the stylesheet needs to know of a place on the wall. */
const at = (place: Record<`--${string}`, number>) => place as CSSProperties;

/**
 * What the products are built with, the most common at the bottom, as in
 * the racks beside it (lib/skyline/racks.ts): there every tool has a floor
 * of its own, in line with its name here. A tool lights that floor and says
 * what it does in one of the products, a product lights its rack and what is in it
 * (the data attributes, read by components/skyline). The wall goes through
 * the tools by itself until somebody picks one.
 */
export function StackWall({ tools, products, racks }: { tools: Tool[]; products: Entry[]; racks: string }) {
  const wall = useRef<HTMLDivElement>(null);
  const [tour, setTour] = useState<number | null>(null);
  const [picked, setPicked] = useState<Choice | null>(null);
  /** What the mouse is on, and what the keyboard is: a page that scrolls under a mouse at rest does not take over from the keys. */
  const [mouse, setMouse] = useState<Choice | null>(null);
  const [keys, setKeys] = useState<Choice | null>(null);
  const peek = mouse ?? keys;
  /** Whoever has picked something once is not shown around again. */
  const [own, setOwn] = useState(false);
  const waits = own || peek !== null;

  useEffect(() => {
    const el = wall.current;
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
    onPointerMove: (e: React.PointerEvent) => {
      if (e.pointerType === "mouse" && !same(mouse, choice)) setMouse(choice);
    },
    onPointerLeave: () => setMouse(null),
    onFocus: (e: React.FocusEvent) => {
      if (e.target.matches(":focus-visible")) setKeys(choice);
    },
    onBlur: () => setKeys(null),
  });

  const floors = tools.map((each, floor) => ({ ...each, floor }));
  const tiers = [...new Set(tools.map((t) => t.in.length))].sort((a, b) => a - b);

  return (
    <div
      data-world-only={only.join(",")}
      data-world-floor={tool ? tools.indexOf(tool) : -1}
      data-world-rack={product ? products.indexOf(product) : -1}
      data-racks={racks}
      data-floors={tools.length}
      className="stack-body"
    >
      <div data-world-dry="over" aria-live={own ? "polite" : "off"} className="wall-says beat-copy front">
        {tool ? (
          <Says name={tool.name} much={tool.in.length === products.length ? `in all ${products.length} products` : `in ${tool.in.length} of ${products.length} products`}>
            {tool.does}
          </Says>
        ) : product ? (
          <Says name={product.name} much={`${product.stack.length} tools`}>
            <span className="sr-only">{product.stack.join(", ")}</span>
            <span aria-hidden>And on top: {besides.join(", ")}.</span>
          </Says>
        ) : (
          <Says name="Pick a tool" much="or a product">
            One shows the products that are built with it, the other all it is built with.
          </Says>
        )}
      </div>
      <div
        ref={wall}
        data-world-rows
        role="toolbar"
        aria-orientation="vertical"
        aria-label="Tools, with the products that are built with them"
        onKeyDown={(event) => rove(event.currentTarget, event)}
        style={at({ "--floors": tools.length })}
        className="wall beat-copy front"
      >
        {tiers.map((count, t) => {
          const own = floors.filter((t) => t.in.length === count).reverse();
          return (
            <div key={count} data-tier={tiers.length - 1 - t} className="tier display">
              <p style={at({ "--from": own[own.length - 1].floor, "--many": own.length })}>
                <span className="sr-only">In </span>
                {count}
                <span className="sr-only"> of the {products.length}:</span>
              </p>
              <ul>
                {own.map((t) => (
                  <li key={t.name} style={at({ "--floor": t.floor })}>
                    <button
                      type="button"
                      tabIndex={t.floor === tools.length - 1 ? 0 : -1}
                      data-on={product ? product.stack.includes(t.name) : tool ? t.name === tool.name : undefined}
                      {...over({ tool: t.floor })}
                    >
                      {t.name}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>
      <div aria-hidden data-world-stage className="stack-stage" />
      <div
        role="toolbar"
        aria-label="Products, with what each is built with"
        onKeyDown={(event) => rove(event.currentTarget, event)}
        className="stack-products beat-copy front"
      >
        {products.map((p, i) => (
          <button key={p.slug} type="button" tabIndex={i === 0 ? 0 : -1} data-world-under={`racks:${i}`} data-on={only.includes(i)} {...over({ product: i })}>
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
