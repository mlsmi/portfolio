import type { CSSProperties } from "react";

import { LANES } from "@/lib/cases";

/** The companion generator's two cron lanes. The motion is illustrative. */
export function CronLanes() {
  return (
    <div className="artefact">
      <div className="artefact-head">
        <p className="artefact-title">The companion generator, two lanes at once</p>
      </div>
      <div className="lanes">
        {LANES.map((lane) => (
          <div key={lane.name} className="lane" style={{ "--n": lane.blocks, "--d": `${lane.seconds}s` } as CSSProperties}>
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
