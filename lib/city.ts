/**
 * Whether the live city runs. What only it can answer is a button only
 * then, and plain words before and without it (components/pick.tsx).
 */
let runs = false;
const heard = new Set<() => void>();

export const cityRuns = () => runs;

export function setCityRuns(now: boolean) {
  if (now === runs) return;
  runs = now;
  heard.forEach((listener) => listener());
}

export function onCity(listener: () => void) {
  heard.add(listener);
  return () => {
    heard.delete(listener);
  };
}
