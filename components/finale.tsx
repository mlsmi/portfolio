import Link from "next/link";

import { ContactForm } from "@/components/contact-form";
import { LocalTime } from "@/components/local-time";
import { OPEN_TO } from "@/lib/facts";
import { SITE } from "@/lib/site-config";

/**
 * Back over the whole city, every product lit, and the reason for the
 * page. The city stands in data-world-stage and scrolls with it.
 */
export function Finale() {
  return (
    <section id="contact" data-beat="finale" aria-labelledby="contact-heading" className="finale">
      <div className="wrap finale-body front">
        <div aria-hidden data-world-stage className="finale-stage" />
        <h2 id="contact-heading" className="display">
          Hire me
        </h2>
        <div className="finale-copy">
          <p>
            I take a product from an empty repository to production, and then to the people searching for it. Six of the eight above I built
            alone, four of them in 2026. On the other two I lead the team.
          </p>
          <p>If you need one engineer who can own the whole of something, tell me what it is.</p>
        </div>
        <div className="finale-form">
          <ContactForm />
        </div>
        <dl className="finale-facts">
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
        <ul className="finale-links">
          <li>
            <a href={SITE.linkedinUrl} target="_blank" rel="noopener noreferrer" className="link">
              LinkedIn
            </a>
          </li>
          <li>
            <a href={SITE.githubUrl} target="_blank" rel="noopener noreferrer" className="link">
              GitHub
            </a>
          </li>
          <li>
            <Link href="/brief" className="link">
              One-page brief
            </Link>
          </li>
        </ul>
      </div>
    </section>
  );
}
