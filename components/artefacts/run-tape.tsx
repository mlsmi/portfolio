"use client";

import { type CSSProperties, useCallback, useEffect, useRef, useState } from "react";

import { RUN } from "@/lib/cases";
import { motionPaused, onMotionChange, pace, stopwatch } from "@/lib/motion";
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
const SPEED = { driven: 19, changed: 3.2 };
/** How long a run that was read stays before it starts again, and a scrubbed one before it goes on. */
const HOLD_SECONDS = 3;
/** Nobody has touched it: how long the one stays before it goes on to the other, and back. */
const NEXT = { driven: 1.4, changed: 6 };
/** How long the road takes to show where the changed copy would have ended. */
const GHOST_SECONDS = 3.4;
/** How long the tape is wound back before a reading, and how long it then lies still. */
const REWINDS = 0.65;
const RESTS = 0.25;

const path = (runs: Array<[number, number]>) => runs.map(([from, n]) => `M${from} 0h${n}v10h-${n}z`).join("");
const clock = (s: number) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, "0")}`;

/**
 * A real run as the leaderboard server receives it: the inputs, read back
 * from the recording, with one checksum of the physics a second. The city
 * reads the same run along on a road of light (lib/run-clock.ts). It goes
 * from the run as driven to the copy with one byte changed, whose reading
 * stops where the game's tests say it does, and back, until somebody takes
 * the switch or drags along the tape. Between two readings the tape is wound
 * back. Without JS or motion the whole tape is simply read.
 */
export function RunTape() {
  const root = useRef<HTMLDivElement>(null);
  const readout = useRef<HTMLSpanElement>(null);
  const range = useRef<HTMLInputElement>(null);
  const [changed, setChanged] = useState(false);
  const [refused, setRefused] = useState(false);
  /** Whoever has touched it goes on alone. */
  const [taken, setTaken] = useState(false);
  const run = useRef({ at: SECONDS, held: 0, ghost: 0, own: false, back: null as { from: number; to: number; t: number } | null });

  const show = useCallback((copy: boolean) => {
    const { at, back, ghost } = run.current;
    const over = copy && !back && at >= REFUSED_AT;
    root.current?.style.setProperty("--at", (at / SECONDS).toFixed(5));
    if (readout.current) readout.current.textContent = clock(at);
    if (range.current && document.activeElement !== range.current) range.current.value = String(at);
    setRunClock({ share: at / SECONDS, refused: over ? 1 : -1, ghost: over ? ghost : 0 });
    setRefused(over);
  }, []);

  const rewind = useCallback((copy: boolean) => {
    Object.assign(run.current, { back: { from: run.current.at, to: copy ? COPY_FROM : 0, t: 0 }, held: 0, ghost: 0 });
  }, []);

  const read = useCallback(
    (copy: boolean) => {
      rewind(copy);
      setChanged(copy);
      setRefused(false);
      // The same copy once more: nothing changes that would start it again.
      root.current?.dispatchEvent(new Event("again"));
    },
    [rewind],
  );

  useEffect(() => {
    const el = root.current;
    const section = el?.closest<HTMLElement>("section") ?? el;
    if (!el || !section) return;
    const stop = changed ? REFUSED_AT : SECONDS;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    const state = run.current;
    const watch = stopwatch();
    let raf = 0;
    let visible = false;

    const tick = (now: number) => {
      raf = 0;
      const dt = watch.read(now);
      if (state.back) {
        const { from, to } = state.back;
        const t = (state.back.t = Math.min(1, state.back.t + dt / REWINDS));
        state.at = from + (to - from) * t * t * (3 - 2 * t);
        if (t >= 1) Object.assign(state, { back: null, held: RESTS });
      } else if (state.held > 0) state.held -= dt;
      else if (state.at < stop) {
        state.at = Math.min(stop, state.at + dt * (changed ? SPEED.changed : SPEED.driven));
        if (state.at >= stop && !changed) state.held = state.own ? HOLD_SECONDS : NEXT.driven;
      } else if (changed && state.ghost < 1) {
        state.ghost = Math.min(1, state.ghost + dt / GHOST_SECONDS);
        if (state.ghost >= 1 && !state.own) state.held = NEXT.changed;
      } else if (!state.own) return read(!changed);
      else rewind(changed);
      show(changed);
      if (visible && pace() > 0 && !(state.own && changed && state.ghost >= 1)) raf = requestAnimationFrame(tick);
    };
    const wake = () => {
      cancelAnimationFrame(raf);
      raf = 0;
      watch.reset();
      if (still.matches || motionPaused()) {
        Object.assign(state, { at: stop, back: null, ghost: 1 });
        show(changed);
      } else if (visible) raf = requestAnimationFrame(tick);
    };
    // It begins once the camera is there: with the pin at the top of the window, or its words well in.
    const pin = section.firstElementChild;
    const pinned = pin && getComputedStyle(pin).position === "sticky";
    const seen = new IntersectionObserver(
      ([entry]) => {
        // Each time it is come to, at the beginning.
        if (entry.isIntersecting && !visible && !still.matches && !motionPaused() && state.at > (changed ? COPY_FROM : 0)) rewind(changed);
        visible = entry.isIntersecting;
        wake();
      },
      { rootMargin: `0px 0px ${pinned ? -88 : -36}% 0px` },
    );
    seen.observe(section);
    // Nobody can see it: it goes back to the start, so that whoever comes to it finds the road dark and sees it begin.
    const away = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting || state.own || still.matches || motionPaused()) return;
      Object.assign(state, { at: 0, back: null, held: RESTS, ghost: 0 });
      setChanged(false);
      show(false);
    });
    away.observe(section);
    const off = onMotionChange(wake);
    const scrubbed = () => {
      Object.assign(state, { back: null, ghost: 0, held: motionPaused() || still.matches ? 0 : HOLD_SECONDS * 0.6 });
      show(changed);
      if (!raf && visible && !motionPaused() && !still.matches) {
        watch.reset();
        raf = requestAnimationFrame(tick);
      }
    };
    el.addEventListener("scrubbed", scrubbed);
    el.addEventListener("again", wake);
    return () => {
      cancelAnimationFrame(raf);
      seen.disconnect();
      away.disconnect();
      off();
      el.removeEventListener("scrubbed", scrubbed);
      el.removeEventListener("again", wake);
    };
  }, [changed, read, rewind, show]);

  const take = () => {
    run.current.own = true;
    setTaken(true);
  };
  const pick = (copy: boolean) => {
    take();
    read(copy);
  };
  const scrub = (event: React.FormEvent<HTMLInputElement>) => {
    take();
    run.current.at = Math.min(Number(event.currentTarget.value), changed ? REFUSED_AT : SECONDS);
    root.current?.dispatchEvent(new Event("scrubbed"));
  };

  return (
    <div ref={root} className="tape" data-changed={changed} data-refused={refused} style={{ "--at": 1 } as CSSProperties}>
      <div className="tape-say">
        <div role="group" aria-label="Which copy the server reads" className="switch">
          <button type="button" aria-pressed={!changed} onClick={() => pick(false)}>
            As I drove it
          </button>
          <button type="button" aria-pressed={changed} onClick={() => pick(true)}>
            One byte changed
          </button>
        </div>
        <p className="tape-note" aria-live={taken ? "polite" : "off"}>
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
