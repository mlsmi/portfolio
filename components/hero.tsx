import type { CSSProperties } from "react";

import { EncryptedText } from "@/components/encrypted-text";
import { HeroName } from "@/components/hero-name";
import { PointerHighlight } from "@/components/pointer-highlight";
import { YearSilhouette } from "@/components/year-silhouette";
import { longDate } from "@/lib/github/calendar";
import { busiestDay } from "@/lib/github/stats";
import type { ContributionDay } from "@/lib/github/types";
import { SITE } from "@/lib/site-config";

const enter = (i: number) => ({ "--enter-i": i }) as CSSProperties;

/**
 * The name stands on the horizon behind the contribution skyline
 * (components/skyline/skyline.tsx draws the city in front of it and moves
 * it with the camera); the copy sits on the floor in front. The layers are
 * z-indexed one by one, so nothing here may open a stacking context around
 * the name (app/globals.css .world).
 */
export function Hero({ days }: { days: ContributionDay[] }) {
  const peak = busiestDay(days);

  return (
    <section id="top" className="hero">
      <YearSilhouette days={days} className="hero-silhouette" />
      <div className="hero-copy bleed grid gap-x-10 gap-y-6 lg:grid-cols-12 lg:items-end">
        <div className="lg:col-span-7">
          <h1>
            <span data-world-name className="hero-name">
              <HeroName text={SITE.name} />
            </span>
            <span className="world-copy hero-fade block">
              {/* Monospace, so the decrypting glyphs never change the line's width. */}
              <span className="enter block font-mono text-base tracking-tight text-accent sm:text-xl" style={enter(0)}>
                <EncryptedText text={SITE.role} />
              </span>
            </span>
          </h1>
          <div className="world-copy hero-fade">
            <p className="enter mt-4 max-w-[56ch] text-base leading-relaxed text-muted sm:text-lg" style={enter(1)}>
              I ship full-stack products with agentic AI: consumer apps, admin
              platforms, LLM pipelines and 3D games. Then I rank them on{" "}
              <PointerHighlight>search engines and LLMs</PointerHighlight> so
              people and{" "}
              {/* "agents" reads as machine text: mono, cyan, a terminal caret,
                  and a decrypt once the pointer box has landed (and on hover). */}
              <span className="whitespace-nowrap">
                <EncryptedText
                  text="agents"
                  delayMs={3000}
                  replayOnHover
                  className="font-mono text-[0.95em] text-accent"
                />
                <span aria-hidden className="term-cursor ml-0.5" style={{ width: "0.45em" }} />
              </span>{" "}
              find them.
            </p>
          </div>
        </div>
        <div className="world-copy hero-fade lg:col-span-5 lg:justify-self-end">
          <div className="enter flex flex-wrap gap-3" style={enter(2)}>
            <a
              href="#contact"
              className="bg-accent px-7 py-3.5 text-base font-semibold text-on-accent transition-[background-color,scale] hover:bg-ink active:scale-[0.98]"
            >
              Hire me
            </a>
            <a
              href="#work"
              className="border border-line-strong bg-bg/60 px-7 py-3.5 text-base font-medium text-ink transition-[color,border-color,scale] hover:border-accent hover:text-accent active:scale-[0.98]"
            >
              See the work
            </a>
          </div>
          {peak ? (
            <p className="enter mt-4 hidden max-w-[44ch] text-sm leading-relaxed text-muted sm:block" style={enter(3)}>
              The city is my last year on GitHub: one tower per day. The tallest is{" "}
              {longDate(peak.date)}, with {peak.count.toLocaleString("en-US")} contributions.
            </p>
          ) : null}
        </div>
      </div>
    </section>
  );
}
