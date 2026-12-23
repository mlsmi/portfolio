import type { ReactNode } from "react";

/**
 * The words of something that can be singled out in the city
 * (data-world-pick and its like, components/skyline/pointer.ts), for those
 * who come to it with the Tab key or hear it read out. It covers all of
 * what it stands in, and is dead until there is a city to answer.
 */
export function Pick({ children }: { children: ReactNode }) {
  return (
    <button type="button" disabled className="pick-out">
      {children}
    </button>
  );
}
