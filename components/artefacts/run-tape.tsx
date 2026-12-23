"use client";

import { type CSSProperties, useEffect, useRef, useState } from "react";

import { RUN } from "@/lib/cases";
import { motionPaused, onMotionChange } from "@/lib/motion";

const LANES = [
  { key: "throttle", label: "Throttle" },
  { key: "brake", label: "Brake" },
  { key: "left", label: "Left" },
  { key: "right", label: "Right" },
  { key: "handbrake", label: "Handbrake" },
] as const;

const SECONDS = RUN.ms / 1000;
/** Where the game's own test suite saw a changed byte at second 30 refused. */
const REFUSED_AT = 31;
/** The tape plays this many times faster than it was driven. */
const SPEED = 10;
const HOLD_SECONDS = 2.6;

const path = (runs: Array<[number, number]>) => runs.map(([from, n]) => `M${from} 0h${n}v10h-${n}z`).join("");
const clock = (s: number) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, "0")}`;

/**
 * A real run as the leaderboard server receives it: the inputs, read back
 * from the recording, with one checksum of the physics a second. Switch to
 * the changed copy and the reading stops where the game's tests say it
 * does. Without JS or motion the whole tape is simply read.
 */
export function RunTape() {
  const root = useRef<HTMLDivElement>(null);
  const readout = useRef<HTMLSpanElement>(null);
  const [changed, setChanged] = useState(false);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const stop = changed ? REFUSED_AT : SECONDS;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    let raf = 0;
    let last = 0;
    let at = 0;
    let held = 0;
    let visible = false;

    const show = () => {
      el.style.setProperty("--at", (at / SECONDS).toFixed(5));
      el.dataset.done = String(at >= stop);
      if (readout.current) readout.current.textContent = clock(at);
    };
    const tick = (now: number) => {
      raf = 0;
      const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
      last = now;
      if (at < stop) at = Math.min(stop, at + dt * SPEED);
      else if ((held += dt) > HOLD_SECONDS && !changed) at = held = 0;
      show();
      if (visible && !(changed && at >= stop)) raf = requestAnimationFrame(tick);
    };
    const wake = () => {
      cancelAnimationFrame(raf);
      raf = last = 0;
      if (still.matches || motionPaused()) {
        at = stop;
        show();
      } else if (visible) raf = requestAnimationFrame(tick);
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
  }, [changed]);

  return (
    <div ref={root} className="artefact tape" data-changed={changed} data-done="true" style={{ "--at": 1 } as CSSProperties}>
      <div className="artefact-head">
        <p className="artefact-title">One of my own runs, as the server receives it</p>
        <div role="group" aria-label="Which copy the server reads" className="switch">
          <button type="button" aria-pressed={!changed} onClick={() => setChanged(false)}>
            As driven
          </button>
          <button type="button" aria-pressed={changed} onClick={() => setChanged(true)}>
            One byte changed
          </button>
        </div>
      </div>
      <div className="tape-lanes" aria-hidden>
        {LANES.map((lane) => (
          <div key={lane.key} className="tape-lane">
            <span>{lane.label}</span>
            <svg viewBox={`0 0 ${RUN.ticks} 10`} preserveAspectRatio="none">
              <path d={path(RUN.runs[lane.key])} />
              <path d={path(RUN.runs[lane.key])} className="tape-read" />
            </svg>
          </div>
        ))}
        <div className="tape-lane tape-checks">
          <span>Checks</span>
          <svg viewBox={`0 0 ${RUN.ticks} 10`} preserveAspectRatio="none">
            <path d={path(Array.from({ length: RUN.checksums }, (_, i) => [i * 60 + 12, 36]))} />
            <path d={path(Array.from({ length: RUN.checksums }, (_, i) => [i * 60 + 12, 36]))} className="tape-read" />
            <path d={path([[(REFUSED_AT - 1) * 60 + 6, 48]])} className="tape-refused" />
          </svg>
        </div>
        <i className="tape-head-line">
          <span ref={readout}>{clock(SECONDS)}</span>
        </i>
      </div>
      <p className="artefact-note" aria-live="polite">
        {changed ? (
          <>
            <b className="text-error">Refused.</b> One steering byte was changed at second 30. A second later the rover is not where the
            recording says it was.
          </>
        ) : (
          <>
            <b>2:12.516, posted.</b> {RUN.ticks.toLocaleString("en-US")} ticks in {RUN.bytes.toLocaleString("en-US")} bytes, and all{" "}
            {RUN.checksums} checks of the physics match.
          </>
        )}
      </p>
    </div>
  );
}
