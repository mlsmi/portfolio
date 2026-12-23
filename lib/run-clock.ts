/**
 * What the run tape is reading right now (components/artefacts/run-tape.tsx
 * keeps it going). The road of light in the city reads along with it
 * (components/skyline/stagehand.ts), so the two never disagree.
 */
export type RunClock = {
  /** 0..1 through the run. */
  share: number;
  /** Seconds since the changed copy was refused, or -1. */
  refused: number;
  /** 0..1: how much of where that copy ends up has been drawn. */
  ghost: number;
};

export const runClock: RunClock = { share: 1, refused: -1, ghost: 0 };

const listeners = new Set<() => void>();

export function setRunClock(next: Partial<RunClock>) {
  Object.assign(runClock, next);
  listeners.forEach((listener) => listener());
}

export function onRunClock(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
