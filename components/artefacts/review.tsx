import { Pick } from "@/components/pick";
import { REVIEW } from "@/lib/cases";
import { FATES } from "@/lib/skyline/rings";

const SAYS: Record<(typeof FATES)[number], string> = {
  clean: "passed as written",
  fixed: "passed once a blocking fault was fixed",
  held: "held back",
};

const DRAFTS = FATES.reduce((n, fate) => n + REVIEW[fate], 0);

/**
 * AirdropStop: what became of the drafts that a reviewer went over, told
 * only to find faults. In the city there is a slab for each, and pointing
 * at a count here singles its slabs out.
 */
export function Review() {
  return (
    <div className="review">
      <p className="artefact-title">
        {DRAFTS} AI drafts, reviewed. <span className="artefact-aside">What passes is&nbsp;listed.</span>
      </p>
      <dl className="kinds">
        {FATES.map((fate, i) => (
          <div key={fate} data-kind={fate} data-world-pick={`rings:${i}`}>
            <dt>
              <Pick first={i === 0}>{SAYS[fate]}</Pick>
            </dt>
            <dd className="display">{REVIEW[fate]}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
