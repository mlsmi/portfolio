import { NewTab } from "@/components/arrows";
import { RunTape } from "@/components/artefacts/run-tape";
import { PHYSICS_URL } from "@/lib/facts";

/**
 * Mars Rally's second stop: a real run as a road of light in the city
 * (lib/skyline/pieces.ts), and under it the recording the server gets.
 */
export function Run() {
  return (
    <section data-beat="run" data-world-caption="Mars Rally|Stage 6, reversed" aria-labelledby="run-heading" className="beat run">
      <div data-pin className="pin run-pin">
        <div data-world-dry="words" className="run-copy beat-copy cascade front">
          <h4 id="run-heading" className="display scene-title herald">
            The server drives every run again.
          </h4>
          <p className="scene-text">
            This is one of mine, stage 6 reversed. The browser sends only what the driver did. The server drives it once more on{" "}
            <a href={PHYSICS_URL} target="_blank" rel="noopener noreferrer" className="link whitespace-nowrap">
              the same physics
              <NewTab />
            </a>
            , tick by tick, and posts its own&nbsp;time.
          </p>
        </div>
        <div aria-hidden data-world-stage className="run-stage" />
        <div data-world-dry className="run-tape beat-copy front">
          <RunTape />
        </div>
      </div>
    </section>
  );
}
