"use client";

import { useEffect, useRef, useState } from "react";

import { motionPaused, onMotionChange } from "@/lib/motion";

type Entry = { slug: string; name: string; stack: string[] };
type Tool = { name: string; in: number[] };

/** How long the wall stays on one tool before it shows the next. */
const EVERY = 2600;

/** Every tool with the products it is behind, the most used first. */
export function rank(products: Entry[]): Tool[] {
  const names = [...new Set(products.flatMap((p) => p.stack))];
  return names
    .map((name) => ({ name, in: products.flatMap((p, i) => (p.stack.includes(name) ? [i] : [])) }))
    .sort((a, b) => b.in.length - a.in.length);
}

/** Five sizes of type, by how many of the products run on it. */
const size = (count: number) => (count > 6 ? 5 : count > 4 ? 4 : count > 2 ? 3 : count);

/**
 * Every technology the products run on, as one wall of type over the
 * screens it lights: a tool shows the products it is behind, a product
 * what it runs on (data-world-only, read by components/skyline). Left
 * alone, the wall goes through the tools by itself.
 */
export function StackWall({ products }: { products: Entry[] }) {
  const tools = rank(products);
  const root = useRef<HTMLDivElement>(null);
  const [tour, setTour] = useState<number | null>(null);
  const [tool, setTool] = useState<string | null>(null);
  const [product, setProduct] = useState<number | null>(null);
  const [peek, setPeek] = useState<number | null>(null);
  const picked = peek ?? product;
  const own = tool !== null || picked !== null;

  // Round the tools that some products share, each set of products once, while nobody is choosing.
  const round = tools.filter(
    (t, i) => t.in.length > 1 && t.in.length < products.length && tools.findIndex((other) => other.in.join() === t.in.join()) === i,
  );
  const stops = round.length;
  useEffect(() => {
    const el = root.current;
    if (!el || own) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    let timer = 0;
    let visible = false;
    const next = () => setTour((at) => (at === null ? 0 : (at + 1) % stops));
    const wake = () => {
      window.clearInterval(timer);
      if (visible && !still.matches && !motionPaused()) timer = window.setInterval(next, EVERY);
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
  }, [own, stops]);

  const shown = own ? tools.find((t) => t.name === tool) : tour === null ? undefined : round[tour];
  const only = picked !== null && tool === null ? [picked] : (shown?.in ?? []);
  const says =
    picked !== null && tool === null
      ? { name: products[picked].name, text: `runs on ${products[picked].stack.length} of these` }
      : shown
        ? { name: shown.name, text: `in ${shown.in.length} of the ${products.length}` }
        : { name: "Bigger", text: "means behind more of the products" };

  return (
    <div ref={root} data-world-only={only.join(",")} className="stack-body">
      <ul data-world-dry className="wall display beat-copy front" onPointerLeave={() => setTool(null)}>
        {tools.map((t) => (
          <li
            key={t.name}
            data-size={size(t.in.length)}
            data-on={picked !== null && tool === null ? t.in.includes(picked) : shown ? t === shown : undefined}
            onPointerEnter={(e) => e.pointerType === "mouse" && setTool(t.name)}
          >
            {t.name}
            <span className="sr-only">, in {t.in.length} products</span>
          </li>
        ))}
      </ul>
      <p aria-hidden data-world-dry className="wall-says beat-copy front">
        <b>{says.name}</b> {says.text}
      </p>
      <div aria-hidden data-world-stage className="stack-stage" />
      <div role="group" aria-label="Show what one product runs on" className="stack-products beat-copy front">
        {products.map((p, i) => (
          <button
            key={p.slug}
            type="button"
            data-world-under={i}
            aria-pressed={product === i}
            data-on={only.includes(i)}
            onClick={() => {
              setTool(null);
              setProduct(product === i ? null : i);
            }}
            onPointerEnter={(e) => e.pointerType === "mouse" && setPeek(i)}
            onPointerLeave={() => setPeek(null)}
          >
            {p.name}
          </button>
        ))}
      </div>
      <p aria-live="polite" className="sr-only">
        {product !== null ? `${products[product].name} runs on ${products[product].stack.join(", ")}` : null}
      </p>
    </div>
  );
}
