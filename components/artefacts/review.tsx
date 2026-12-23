import { REVIEW } from "@/lib/cases";
import { FATES } from "@/lib/skyline/rings";

const SAYS: Record<(typeof FATES)[number], string> = {
  clean: "passed as written",
  fixed: "passed once a blocking fault was fixed",
  held: "held back",
};

/**
 * AirdropStop: what became of the drafts that a reviewer went over, told
 * only to find faults. In the city there is a slab for each, and pointing
 * at a count here singles its slabs out.
 */
export function Review() {
  return (
    <dl className="kinds">
      {FATES.map((fate, i) => (
        <div key={fate} data-kind={fate} data-world-pick={`rings:${i}`}>
          <dt>{SAYS[fate]}</dt>
          <dd className="display">{REVIEW[fate]}</dd>
        </div>
      ))}
    </dl>
  );
}
