import Link from "next/link";

import { Out } from "@/components/arrows";
import { ContactForm } from "@/components/contact-form";
import { LocalTime } from "@/components/local-time";
import { ShareBrief } from "@/components/share-brief";
import { OPEN_TO } from "@/lib/facts";
import { SITE } from "@/lib/site-config";

/**
 * The end of the year, and past it an empty plot: tomorrow. It goes up as
 * the form is filled in (lib/plot.ts) and stands where data-world-stage
 * is. The words stand on the horizon behind it, as the name does in the
 * hero, and are there from the moment the camera sets off for them. So
 * nothing around them may open a stacking context (app/styles/scene.css
 * .world). data-world-opening is what a visitor reads first here: in
 * upright windows the camera sets off once that is where one reads.
 */
export function Finale() {
  return (
    <section id="contact" data-beat="finale" aria-labelledby="contact-heading" className="finale">
      <div className="wrap finale-body">
        <div aria-hidden data-world-stage className="finale-stage" />
        <h2 id="contact-heading" data-world-sign className="display finale-title">
          <span>Hire me</span>
        </h2>
        {/* One column where the window is wide; otherwise the form comes between its parts. */}
        <div className="finale-words">
          <dl data-world-dry data-world-opening className="finale-facts front">
            {OPEN_TO.map((fact) => (
              <div key={fact.label}>
                <dt>{fact.label}</dt>
                <dd>
                  {fact.value}
                  {"clock" in fact ? <LocalTime /> : null}
                </dd>
              </div>
            ))}
          </dl>
          <div className="finale-links front">
            {SITE.email ? (
              <a href={`mailto:${SITE.email}`} className="button">
                {SITE.email}
              </a>
            ) : null}
            <a href={SITE.linkedinUrl} target="_blank" rel="noopener noreferrer" className="button">
              LinkedIn
              <Out />
            </a>
            <a href={SITE.githubUrl} target="_blank" rel="noopener noreferrer" className="button">
              GitHub
              <Out />
            </a>
          </div>
          <div data-world-dry="words" className="finale-copy front">
            <p>
              I take a product from an empty repository to production, and then to the people searching for it. Four of the eight above did not
              exist when 2026 began.
            </p>
            <p>If you need one engineer who can own the whole of something, tell me what it is.</p>
          </div>
          <div className="finale-brief front">
            <p>Everything above on one A4 page, to pass on or to print.</p>
            <div>
              <Link href="/brief" className="button">
                One-page brief
              </Link>
              <ShareBrief />
            </div>
          </div>
        </div>
        <div className="finale-form front">
          <ContactForm />
        </div>
      </div>
    </section>
  );
}
