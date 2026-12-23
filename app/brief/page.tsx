import type { Metadata } from "next";
import Link from "next/link";

import { PrintButton } from "@/components/print-button";
import { host, roleOf } from "@/components/project-parts";
import { CHECKS } from "@/lib/cases";
import { OPEN_TO } from "@/lib/facts";
import { getGitHubActivity } from "@/lib/github/fetch";
import { getLiveProjects } from "@/lib/live";
import { SITE, siteUrl } from "@/lib/site-config";
import { SKILL_GROUPS } from "@/lib/skills";
import { numberWord } from "@/lib/words";

import "./brief.css";

/** The same daily numbers as the front page. */
export const revalidate = 86400;

const TITLE = `${SITE.name} on one page`;

export const metadata: Metadata = {
  title: TITLE,
  description: `${SITE.role}: eight products in production, the numbers behind them and the stack, on one page to read or print.`,
  alternates: { canonical: "/brief" },
};

const address = (url: string) => url.replace(/^https?:\/\/(www\.)?/, "");

/** Everything the front page shows, for whoever has a minute or a printer. */
export default async function Brief() {
  const [{ data }, { projects }] = await Promise.all([getGitHubActivity(), getLiveProjects()]);
  const checks = CHECKS.reduce((n, c) => n + c.count, 0);
  const solo = projects.filter((p) => !p.role).length;

  return (
    <main id="main" className="brief wrap">
      <header className="brief-head">
        <div>
          <h1 className="display">{SITE.name}</h1>
          <p className="brief-role">{SITE.role}</p>
          <p className="brief-lead">
            I take a product from an empty repository to production, and then to the people searching for it. {numberWord(solo)} of the {numberWord(projects.length).toLowerCase()} below I
            built alone; on the other two I lead a three-person team.
          </p>
        </div>
        <dl className="brief-facts">
          {OPEN_TO.map((fact) => (
            <div key={fact.label}>
              <dt>{fact.label}</dt>
              <dd>{fact.value}</dd>
            </div>
          ))}
          <div>
            <dt>Reach me</dt>
            <dd>
              <Link href="/#contact" className="link">
                {address(siteUrl())}/#contact
              </Link>
              {SITE.email ? (
                <a href={`mailto:${SITE.email}`} className="link">
                  {SITE.email}
                </a>
              ) : null}
              <a href={SITE.linkedinUrl} className="link">
                {address(SITE.linkedinUrl)}
              </a>
              <a href={SITE.githubUrl} className="link">
                {address(SITE.githubUrl)}
              </a>
            </dd>
          </div>
        </dl>
      </header>

      <section aria-labelledby="brief-products">
        <h2 id="brief-products" className="display">
          {numberWord(projects.length)} products in production
        </h2>
        <table className="brief-products">
          <thead>
            <tr>
              <th scope="col">Product</th>
              <th scope="col">What it is</th>
              <th scope="col">In numbers</th>
            </tr>
          </thead>
          <tbody>
            {projects.map((project) => (
              <tr key={project.slug}>
                <th scope="row">
                  <span className="display">{project.name}</span>
                  <span>{roleOf(project)}</span>
                  {project.url ? (
                    <a href={project.url} className="link">
                      {host(project.url)}
                      {project.adults ? " (18+)" : null}
                    </a>
                  ) : (
                    <span>Internal</span>
                  )}
                </th>
                <td>{project.brief ?? project.pitch}</td>
                <td>
                  <ul>
                    {project.metrics.map((metric) => (
                      <li key={metric.label}>
                        <b>{metric.value}</b> {metric.label}
                      </li>
                    ))}
                  </ul>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section aria-labelledby="brief-method" className="brief-method">
        <h2 id="brief-method" className="display">
          How I work
        </h2>
        <p>
          AI agents write most of the code. I write the specification and the checks, and I decide what ships: {checks.toLocaleString("en-US")}{" "}
          tests and checks guard the six products I built alone. The last year on GitHub holds {data.totalLastYear.toLocaleString("en-US")}{" "}
          contributions, my agents&rsquo; commits included.
        </p>
      </section>

      <section aria-labelledby="brief-skills">
        <h2 id="brief-skills" className="display">
          Skills
        </h2>
        <dl className="brief-skills">
          {SKILL_GROUPS.map((group) => (
            <div key={group.name}>
              <dt>{group.name}</dt>
              <dd>{group.items.join("; ")}</dd>
            </div>
          ))}
        </dl>
      </section>

      <p className="brief-actions">
        <PrintButton />
        <Link href="/" className="button">
          See it in 3D
        </Link>
      </p>
    </main>
  );
}
