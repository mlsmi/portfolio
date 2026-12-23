"use client";

import { type CSSProperties, useEffect, useRef, useState } from "react";

import { MESSAGE_PARTS } from "@/lib/cases";
import { CUT, WORDS, alongLine, cutOff, fresh, step, underway, whole } from "@/lib/failover";
import { motionPaused, onMotionChange, pace, stopwatch } from "@/lib/motion";
import { setReply } from "@/lib/reply";

const MODELS = ["Model A", "Model B"];
/** From each model through the classifier to the reply, in per cent of the drawing. */
const WAYS = [16, 84].map((y) => [22, y, 29, y, 29, 50, 36, 50, 54, 50, 62, 50]);
/** How it ends, left alone. */
const DONE = whole();
/** On a page that stands still every press cuts it off somewhere else. */
const ELSEWHERE = [5, 20, CUT];

const line = (way: number[], from: number, to: number) =>
  way.slice(from * 2, to * 2).reduce((d, v, i) => `${d}${i === 0 ? "M" : i % 2 ? " " : "L"}${v}`, "");

/**
 * AI Angels: what happens to a reply when its model fails in the middle of
 * a sentence (lib/failover.ts). Two of them stand ready, one writes, and a
 * safety classifier reads along. The button cuts off
 * whichever is writing. Server HTML and still pages show how it ends; in
 * the 3D city the same reply lights up a tower (lib/skyline/reply-tower.ts),
 * and only the sentence and the button are left of this.
 */
export function Failover() {
  const root = useRef<HTMLDivElement>(null);
  const reply = useRef(DONE);
  const moving = useRef(false);
  const presses = useRef(0);
  const [{ by, writes, cut }, show] = useState(DONE);
  const [said, say] = useState("");
  const stateOf = (i: number) => (cut === i ? "cut" : writes === i ? "on" : "off");
  /** Which one a press cuts off: once the reply stands whole, the one that begins the next. */
  const next = by.length < WORDS.length ? writes : 0;

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const dots = Array.from(el.querySelectorAll<HTMLElement>("[data-dot]"));
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    const watch = stopwatch();
    let raf = 0;
    let visible = false;

    const tick = (now: number) => {
      const was = reply.current;
      const is = (reply.current = step(was, watch.read(now)));
      setReply(is);
      if (is.by !== was.by || is.writes !== was.writes || is.cut !== was.cut) show(is);
      const list = underway(is);
      dots.forEach((dot, i) => {
        dot.hidden = i >= list.length;
        if (dot.hidden) return;
        const [x, y] = alongLine(WAYS[is.writes], list[i], 3);
        dot.style.left = `${x.toFixed(2)}%`;
        dot.style.top = `${y.toFixed(2)}%`;
        dot.dataset.by = String(is.writes);
      });
      if (pace() > 0) raf = requestAnimationFrame(tick);
    };
    const wake = () => {
      cancelAnimationFrame(raf);
      watch.reset();
      moving.current = visible && !still.matches && !motionPaused();
      if (moving.current) {
        if (reply.current.own && reply.current.by.length === WORDS.length) reply.current = fresh();
        raf = requestAnimationFrame(tick);
      } else if (visible) {
        dots.forEach((dot) => (dot.hidden = true));
        show((reply.current = whole()));
        setReply(reply.current);
      }
    };
    const seen = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      wake();
    });
    seen.observe(el);
    const off = onMotionChange(wake);
    return () => {
      cancelAnimationFrame(raf);
      seen.disconnect();
      off();
    };
  }, []);

  const press = () => {
    reply.current = moving.current ? cutOff(reply.current, true) : whole(ELSEWHERE[presses.current++ % ELSEWHERE.length]);
    show(reply.current);
    setReply(reply.current);
    const { cut, writes } = reply.current;
    // Twice the same words would be read out once.
    say((was) => `${MODELS[cut]} is cut off. ${MODELS[writes]} finishes the reply.${was.endsWith("\u00a0") ? "" : "\u00a0"}`);
  };

  return (
    <div ref={root} className="artefact failover">
      <div data-world-dry className="artefact-head">
        <p className="artefact-title">
          When one model fails, the other answers. <span className="artefact-aside">A diagram</span>
        </p>
        <button type="button" data-world-acts className="button" onClick={press}>
          Cut off {MODELS[next]}
        </button>
        <p aria-live="polite" className="sr-only">
          {said}
        </p>
      </div>
      <div
        role="img"
        aria-label="A diagram. Two models stand ready, one writes the reply, and a safety classifier reads along. When the one that writes is cut off, the other answers."
        className="failover-view"
      >
        <svg viewBox="0 0 100 100" preserveAspectRatio="none">
          {WAYS.map((way, i) => (
            <path key={i} d={line(way, 0, 4)} data-state={stateOf(i)} />
          ))}
          <path d={line(WAYS[0], 4, 6)} data-state="on" />
        </svg>
        {MODELS.map((name, i) => (
          <p key={name} className="failover-box failover-model" data-by={i} data-state={stateOf(i)}>
            <b>{name}</b>
            <span>{cut === i ? "cut off" : writes === i ? "writes" : "ready"}</span>
          </p>
        ))}
        <p className="failover-box failover-check">
          <b>Safety classifier</b>
          <span>reads along</span>
        </p>
        <p className="failover-box failover-reply">
          {WORDS.map((length, i) => (
            <i key={i} data-by={by[i] ?? "none"} style={{ "--w": length } as CSSProperties} />
          ))}
        </p>
        {Array.from({ length: 5 }, (_, i) => (
          <i key={i} data-dot hidden className="failover-dot" />
        ))}
      </div>
      <dl className="failover-parts">
        {MESSAGE_PARTS.map((part) => (
          <div key={part.name}>
            <dt>{part.name}</dt>
            <dd>{part.what}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
