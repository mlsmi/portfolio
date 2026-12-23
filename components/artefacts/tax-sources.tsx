"use client";

import { useRef, useState } from "react";

import { TAX_SOURCES } from "@/lib/cases";
import countries from "@/lib/cases/countries.json";

const COLUMNS = 29;
const ROWS = Math.ceil(TAX_SOURCES.length / COLUMNS);
const squares = (bit: "0" | "1") =>
  [...TAX_SOURCES].map((b, i) => (b === bit ? `M${(i % COLUMNS) * 10} ${Math.floor(i / COLUMNS) * 10}h7.4v7.4h-7.4z` : "")).join("");

/**
 * buybitcoinsmart: a square for each of 232 countries, lit where a tax
 * guide could quote an official source. Pointing at one says which it is.
 */
export function TaxSources() {
  const svg = useRef<SVGSVGElement>(null);
  const [at, setAt] = useState(-1);
  const lit = TAX_SOURCES[at] === "1";

  const read = (event: React.PointerEvent) => {
    const box = svg.current?.getBoundingClientRect();
    if (!box) return;
    const column = Math.floor(((event.clientX - box.left) / box.width) * COLUMNS);
    const row = Math.floor(((event.clientY - box.top) / box.height) * ROWS);
    const i = row * COLUMNS + column;
    setAt(column >= 0 && column < COLUMNS && row >= 0 && i < TAX_SOURCES.length ? i : -1);
  };

  return (
    <div className="sources">
      <svg
        ref={svg}
        viewBox={`0 0 ${COLUMNS * 10 - 2.6} ${ROWS * 10 - 2.6}`}
        role="img"
        aria-label="232 squares, one per country: 83 are lit"
        onPointerMove={read}
        onPointerDown={read}
        onPointerLeave={() => setAt(-1)}
      >
        <path d={squares("0")} fill="var(--heat-0)" stroke="var(--line-strong)" strokeWidth="0.5" />
        <path d={squares("1")} fill="var(--accent)" />
        {at >= 0 ? (
          <rect x={(at % COLUMNS) * 10 - 1} y={Math.floor(at / COLUMNS) * 10 - 1} width="9.4" height="9.4" fill="none" stroke="var(--ink)" />
        ) : null}
      </svg>
      <p>
        {at >= 0 ? (
          <>
            <b>{countries[at]}</b> {lit ? "official source quoted" : "no official source found"}
          </>
        ) : (
          "One square per country, lit where a guide quotes an official source"
        )}
      </p>
    </div>
  );
}
