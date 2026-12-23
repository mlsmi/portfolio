"use client";

import { type CSSProperties, useCallback, useEffect, useRef, useState } from "react";

import { RUN } from "@/lib/cases";
import { motionPaused, onMotionChange } from "@/lib/motion";
import { setRunClock } from "@/lib/run-clock";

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
/** The changed copy is picked up shortly before that, and read more slowly. */
const COPY_FROM = 24;
/** Seconds of the run read in one second, as driven and changed. */
const SPEED = { driven: 11, changed: 3.2 };
/** How long a run that was read stays before it starts again, and a scrubbed one before it goes on. */
const HOLD_SECONDS = 3;
/** How long the road takes to show where the changed copy would have ended. */
const GHOST_SECONDS = 3.4;

const path = (runs: Array<[number, number]>) => runs.map(([from, n]) => `M${from} 0h${n}v10h-${n}z`).join("");
const clock = (s: number) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, "0")}`;

/**
 * A real run as the leaderboard server receives it: the inputs, read back
 * from the recording, with one checksum of the physics a second. The city
 * reads the same run along on a road of light (lib/run-clock.ts). Drag
 * along the tape to go through it; switch to the changed copy, and the
 * reading stops where the game's tests say it does. Without JS or motion
 * the whole tape is simply read.
 */
export function RunTape() {
  const root = useRef<HTMLDivElement>(null);
  const readout = useRef<HTMLSpanElement>(null);
  const range = useRef<HTMLInputElement>(null);
  const [changed, setChanged] = useState(false);
  const [refused, setRefused] = useState(false);
  const run = useRef({ at: SECONDS, held: 0, ghost: 0 });

  const show = useCallback((copy: boolean) => {
    const { at, ghost } = run.current;
    const over = copy && at >= REFUSED_AT;
    root.current?.style.setProperty("--at", (at / SECONDS).toFixed(5));
    if (readout.current) readout.current.textContent = clock(at);
    if (range.current && document.activeElement !== range.current) range.current.value = String(at);
    setRunClock({ share: at / SECONDS, refused: over ? 1 : -1, ghost: over ? ghost : 0 });
    setRefused(over);
  }, []);

  useEffect(() => {
    const el = root.current;
    const section = el?.closest<HTMLElement>("section") ?? el;
    if (!el || !section) return;
    const stop = changed ? REFUSED_AT : SECONDS;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    const state = run.current;
    let raf = 0;
    let last = 0;
    let visible = false;

    const tick = (now: number) => {
      raf = 0;
      const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
      last = now;
      if (state.held > 0) state.held -= dt;
      else if (state.at < stop) {
        state.at = Math.min(stop, state.at + dt * (changed ? SPEED.changed : SPEED.driven));
        if (state.at >= stop && !changed) state.held = HOLD_SECONDS;
      } else if (changed) state.ghost = Math.min(1, state.ghost + dt / GHOST_SECONDS);
      else state.at = 0;
      show(changed);
      if (visible && !(changed && state.ghost >= 1)) raf = requestAnimationFrame(tick);
    };
    const wake = () => {
      cancelAnimationFrame(raf);
      raf = last = 0;
      if (still.matches || motionPaused()) {
        state.at = stop;
        state.ghost = 1;
        show(changed);
      } else if (visible) raf = requestAnimationFrame(tick);
    };
    const seen = new IntersectionObserver(([entry]) => {
      // Each time it is come to, it begins at the beginning.
      if (entry.isIntersecting && !visible && !still.matches && !motionPaused()) Object.assign(state, { at: changed ? COPY_FROM : 0, held: 0.5, ghost: 0 });
      visible = entry.isIntersecting;
      wake();
    });
    seen.observe(section);
    const off = onMotionChange(wake);
    const scrubbed = () => {
      state.ghost = 0;
      state.held = motionPaused() || still.matches ? 0 : HOLD_SECONDS * 0.6;
      show(changed);
      if (!raf && visible && !motionPaused() && !still.matches) {
        last = 0;
        raf = requestAnimationFrame(tick);
      }
    };
    el.addEventListener("scrubbed", scrubbed);
    return () => {
      cancelAnimationFrame(raf);
      seen.disconnect();
      off();
      el.removeEventListener("scrubbed", scrubbed);
    };
  }, [changed, show]);

  const read = (copy: boolean) => {
    Object.assign(run.current, { at: copy ? COPY_FROM : 0, held: 0, ghost: 0 });
    setChanged(copy);
    setRefused(false);
  };
  const scrub = (event: React.FormEvent<HTMLInputElement>) => {
    run.current.at = Math.min(Number(event.currentTarget.value), changed ? REFUSED_AT : SECONDS);
    root.current?.dispatchEvent(new Event("scrubbed"));
  };

  return (
    <div ref={root} className="tape" data-changed={changed} data-refused={refused} style={{ "--at": 1 } as CSSProperties}>
      <div className="tape-say">
        <div role="group" aria-label="Which copy the server reads" className="switch">
          <button type="button" aria-pressed={!changed} onClick={() => read(false)}>
            As I drove it
          </button>
          <button type="button" aria-pressed={changed} onClick={() => read(true)}>
            One byte changed
          </button>
        </div>
        <p className="tape-note" aria-live="polite">
          {!changed ? (
            <>
              <b>2:12.516, posted.</b> {RUN.ticks.toLocaleString("en-US")} ticks in {RUN.bytes.toLocaleString("en-US")} bytes, and all{" "}
              {RUN.checksums} checks of the physics match.
            </>
          ) : refused ? (
            <>
              <b className="text-error">Refused at 0:31.</b> The two runs are six millimetres apart by then. Left to drive on, the copy leaves the
              road and never finishes.
            </>
          ) : (
            <>
              <b>Reading the copy.</b> It is the same run, with one steering byte changed at second 30.
            </>
          )}
        </p>
      </div>
      <div className="tape-lanes">
        {LANES.map((lane) => (
          <div key={lane.key} aria-hidden className="tape-lane">
            <span>{lane.label}</span>
            <svg viewBox={`0 0 ${RUN.ticks} 10`} preserveAspectRatio="none">
              <path d={path(RUN.runs[lane.key])} />
              <path d={path(RUN.runs[lane.key])} className="tape-read" />
            </svg>
          </div>
        ))}
        <div aria-hidden className="tape-lane tape-checks">
          <span>Checks</span>
          <svg viewBox={`0 0 ${RUN.ticks} 10`} preserveAspectRatio="none">
            <path d={path(Array.from({ length: RUN.checksums }, (_, i) => [i * 60 + 12, 36]))} />
            <path d={path(Array.from({ length: RUN.checksums }, (_, i) => [i * 60 + 12, 36]))} className="tape-read" />
            <path d={path([[(REFUSED_AT - 1) * 60, 60]])} className="tape-refused" />
          </svg>
        </div>
        <i aria-hidden className="tape-head-line">
          <span ref={readout}>{clock(SECONDS)}</span>
        </i>
        <input
          ref={range}
          type="range"
          min={0}
          max={SECONDS}
          step={0.1}
          defaultValue={SECONDS}
          aria-label="Second of the run"
          onInput={scrub}
          className="tape-scrub"
        />
      </div>
    </div>
  );
}
