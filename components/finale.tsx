import Link from "next/link";

import { ContactForm } from "@/components/contact-form";
import { LocalTime } from "@/components/local-time";
import { ShareBrief } from "@/components/share-brief";
import { OPEN_TO } from "@/lib/facts";
import { SITE } from "@/lib/site-config";

/**
 * The end of the year, and past it an empty plot: tomorrow. It goes up as
 * the form is filled in (lib/plot.ts) and stands where data-world-stage
 * is. The words stand on the horizon behind it, as the name does in the
 * hero, so nothing around them may open a stacking context
 * (app/styles/scene.css .world).
 */
export function Finale() {
  return (
    <section id="contact" data-beat="finale" aria-labelledby="contact-heading" className="finale">
      <div className="wrap finale-body">
        <div aria-hidden data-world-stage className="finale-stage" />
        <h2 id="contact-heading" className="display finale-title">
          Hire me
        </h2>
        <div className="finale-copy front">
          <p>
            I take a product from an empty repository to production, and then to the people searching for it. Six of the eight above I built
            alone, four of them in 2026. On the other two I lead the team.
          </p>
          <p>If you need one engineer who can own the whole of something, tell me what it is.</p>
        </div>
        <div className="finale-form front">
          <ContactForm />
        </div>
        <div className="finale-brief front">
          <p>To pass on, or to print: everything above on one A4 page.</p>
          <div>
            <Link href="/brief" className="button">
              One-page brief
            </Link>
            <ShareBrief />
          </div>
        </div>
        <dl className="finale-facts front">
          {OPEN_TO.map((fact) => (
            <div key={fact.label}>
              <dt>{fact.label}</dt>
              <dd>
                {fact.value}
                {"clock" in fact ? <LocalTime /> : null}
              </dd>
            </div>
          ))}
          <div>
            <dt>Elsewhere</dt>
            <dd className="finale-links">
              <a href={SITE.linkedinUrl} target="_blank" rel="noopener noreferrer" className="link">
                LinkedIn
              </a>
              <a href={SITE.githubUrl} target="_blank" rel="noopener noreferrer" className="link">
                GitHub
              </a>
              {SITE.email ? (
                <a href={`mailto:${SITE.email}`} className="link">
                  {SITE.email}
                </a>
              ) : null}
            </dd>
          </div>
        </dl>
      </div>
    </section>
  );
}
