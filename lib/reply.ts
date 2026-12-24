import { type Reply, whole } from "@/lib/failover";

/**
 * The reply that AI Angels' two models are writing right now
 * (components/artefacts/failover.tsx keeps it going). The tower in the city
 * shows the same one, word by word (components/skyline/stagehand.ts).
 */
export const reply: { now: Reply } = { now: whole() };

const listeners = new Set<() => void>();

export function setReply(next: Reply) {
  reply.now = next;
  listeners.forEach((listener) => listener());
}

export function onReply(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
