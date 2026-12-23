"use client";

import { useState } from "react";

type Entry = { slug: string; name: string; stack: string[] };

/**
 * Every technology the products run on, as one wall of type. All of it is
 * lit at first; picking a product leaves only what it runs on.
 */
export function StackWall({ products }: { products: Entry[] }) {
  const [slug, setSlug] = useState<string | null>(null);
  const [peek, setPeek] = useState<string | null>(null);
  const current = products.find((p) => p.slug === (peek ?? slug));
  const techs = [...new Set(products.flatMap((p) => p.stack))];

  return (
    <div>
      <div role="group" aria-label="Show what one product runs on" className="chips">
        <button type="button" aria-pressed={slug === null} onClick={() => setSlug(null)} className="chip">
          Everything
        </button>
        {products.map((p) => (
          <button
            key={p.slug}
            type="button"
            aria-pressed={slug === p.slug}
            onClick={() => setSlug(slug === p.slug ? null : p.slug)}
            onPointerEnter={(e) => e.pointerType === "mouse" && setPeek(p.slug)}
            onPointerLeave={() => setPeek(null)}
            className="chip"
          >
            {p.name}
          </button>
        ))}
      </div>
      <ul className="wall display">
        {techs.map((tech) => (
          <li key={tech} data-on={!current || current.stack.includes(tech)}>
            {tech}
          </li>
        ))}
      </ul>
      <p aria-live="polite" className="sr-only">
        {current && slug ? `${current.name} runs on ${current.stack.join(", ")}` : null}
      </p>
    </div>
  );
}
