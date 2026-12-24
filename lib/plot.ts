/**
 * Tomorrow's plot at the edge of the city (components/skyline/stagehand.ts):
 * it goes up a floor for every field of the contact form that is filled in,
 * and all the way once a message has really been sent.
 */
export type Plot = { floors: number; of: number; sent: boolean };

export const plot: Plot = { floors: 0, of: 3, sent: false };

const listeners = new Set<() => void>();

export function setPlot(next: Partial<Plot>) {
  Object.assign(plot, next);
  listeners.forEach((listener) => listener());
}

export function onPlot(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
