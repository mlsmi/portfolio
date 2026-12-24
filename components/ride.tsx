import { shortDate } from "@/lib/github/calendar";
import type { ContributionData } from "@/lib/github/types";

/**
 * Through the year at street level. The camera passes one tower per day;
 * the ticker, written by components/skyline/skyline.tsx, reads out the day
 * it is at. Without the 3D view this is a line of text. data-world-words:
 * how far into the ride those words stand there.
 */
export function Ride({ data }: { data: ContributionData }) {
  const last = data.days[data.days.length - 1];
  return (
    <section data-beat="ride" aria-labelledby="ride-heading" className="beat ride">
      <div data-pin className="pin ride-pin front">
        <div data-world-words="0.43" className="wrap beat-copy cascade ride-copy">
          <h2 id="ride-heading" className="display scene-title herald">
            Every tower is one day.
          </h2>
          <p data-world-dry className="scene-text">
            As tall as what shipped on it, by me and the agents I direct. <span className="ride-tap">Tap one for its&nbsp;day.</span>
          </p>
          <p>
            <a href="#work" className="link ride-skip">
              Skip to the work
            </a>
          </p>
        </div>
        <div aria-hidden data-world-words="1" className="wrap beat-copy ticker">
          <p data-world-day className="display ticker-day">
            {last ? shortDate(last.date) : null}
          </p>
          <p>
            <b data-world-count>{last?.count.toLocaleString("en-US")}</b> that day
          </p>
          <p>
            <b data-world-sum>{data.totalLastYear.toLocaleString("en-US")}</b> so far
          </p>
        </div>
      </div>
    </section>
  );
}
