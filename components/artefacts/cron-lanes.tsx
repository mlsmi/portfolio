import type { CSSProperties } from "react";

import { LANES } from "@/lib/cases";

/** The companion generator's two cron lanes. A diagram: how long the blocks are is not measured. */
export function CronLanes() {
  return (
    <div data-world-dry className="artefact crons">
      <div className="artefact-head">
        <p className="artefact-title">The companion generator&rsquo;s two lanes</p>
        <p className="artefact-aside">A diagram, not to scale</p>
      </div>
      <div className="lanes">
        {LANES.map((lane) => (
          <div key={lane.name} className="lane" data-lane={lane.key} style={{ "--n": lane.blocks, "--d": `${lane.seconds}s` } as CSSProperties}>
            <p>
              <b>{lane.name}</b>
              <span>{lane.steps.join(", ")}</span>
            </p>
            <div className="lane-track" aria-hidden>
              <div>
                {Array.from({ length: lane.blocks * 2 }, (_, i) => (
                  <i key={i} />
                ))}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
