import { ContactForm } from "@/components/contact-form";
import { LocalTime } from "@/components/local-time";
import { YearSilhouette } from "@/components/year-silhouette";
import type { ContributionDay } from "@/lib/github/types";
import { SITE } from "@/lib/site-config";

const LINKS = [
  { href: SITE.linkedinUrl, label: "LinkedIn" },
  { href: SITE.githubUrl, label: `github.com/${SITE.handle}` },
];

export function ContactSection({ days }: { days: ContributionDay[] }) {
  return (
    // data-glow: GlowField lights the dot field under the cursor.
    <section
      id="contact"
      data-glow
      aria-labelledby="contact-heading"
      className="relative isolate overflow-hidden border-t border-line-strong"
    >
      <div aria-hidden className="dot-field" />
      <div className="wrap pt-24 sm:pt-32">
        <h2 id="contact-heading" className="reveal display text-[clamp(7rem,30vw,28rem)] leading-[0.78] text-ink">
          Hire me
        </h2>
        <div className="mt-14 grid gap-12 sm:mt-20 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <p className="max-w-[40ch] text-xl leading-relaxed text-ink/90">
              Hiring for a team, or need a product built and run end to end?
              Tell me what you are working on.
            </p>
            <dl className="mt-10 max-w-md text-base">
              {[
                { label: "Open to", value: "Full-time roles and project contracts" },
                {
                  label: "Based in",
                  value: (
                    <>
                      {SITE.location}
                      <LocalTime />
                    </>
                  ),
                },
                { label: "Working", value: "Remote, EU hours" },
              ].map((fact) => (
                <div key={fact.label} className="flex gap-4 border-t border-line py-3.5">
                  <dt className="w-24 shrink-0 text-muted">{fact.label}</dt>
                  <dd className="text-ink">{fact.value}</dd>
                </div>
              ))}
            </dl>
            <ul className="mt-8 flex flex-wrap gap-x-8 gap-y-3">
              {LINKS.map((link) => (
                <li key={link.href}>
                  <a
                    href={link.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-base text-ink underline decoration-accent decoration-1 underline-offset-8 transition-colors hover:text-accent"
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
          <div className="lg:col-span-7">
            <div data-glow className="glow-panel border border-line-strong bg-surface p-5 sm:p-8">
              <span aria-hidden className="glow-bloom" />
              <ContactForm />
            </div>
          </div>
        </div>
      </div>
      {/* The page ends where it began: the same year, side on. */}
      <YearSilhouette days={days} className="mt-20 block h-32 w-full text-[#0d1b29] sm:mt-28 sm:h-56" />
    </section>
  );
}
