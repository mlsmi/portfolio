import { Out } from "@/components/arrows";
import { Sheet } from "@/components/sheet";
import { longDate, monthYear } from "@/lib/github/calendar";
import type { ShownProject } from "@/lib/live";
import { NOTES } from "@/lib/notes";

/** Pieces shared by the stops and the trio. */

export function host(url: string): string {
  return new URL(url).host.replace(/^www\./, "");
}

/** Who made it, and since when. */
export function roleOf(project: ShownProject): string {
  const role = project.role ?? "Built solo, end to end";
  return project.since ? `${role}, since ${monthYear(project.since)}` : role;
}

/** "Label: detail" with its label on a line of its own, so long lists scan. */
function Highlight({ text }: { text: string }) {
  const i = text.indexOf(": ");
  const [label, detail] = i > 0 && i <= 48 ? [text.slice(0, i), text.slice(i + 2)] : [null, text];
  return (
    <>
      {label ? <b>{label}</b> : null}
      {`${detail.charAt(0).toUpperCase()}${detail.slice(1)}.`}
    </>
  );
}

export function Metrics({ project }: { project: ShownProject }) {
  return (
    <dl className="metrics">
      {project.metrics.map((metric) => (
        <div key={metric.label}>
          <dt>{metric.label}</dt>
          <dd className="display">{metric.value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Story({ project }: { project: ShownProject }) {
  return (
    <dl className="story">
      {project.story.map((row) => (
        <div key={row.label}>
          <dt>{row.label}</dt>
          <dd>{row.text}</dd>
        </div>
      ))}
    </dl>
  );
}

/** `short`: where a phone has no room for the address, it reads "Visit site" there. */
export function Visit({ project, short }: { project: ShownProject; short?: boolean }) {
  if (!project.url) return null;
  return (
    <a href={project.url} target="_blank" rel="noopener noreferrer" className="button button-solid">
      {project.visit ?? (
        <span>
          Visit <span className={short ? "visit-host" : undefined}>{host(project.url)}</span>
          {short ? (
            <span aria-hidden className="visit-site">
              site
            </span>
          ) : null}
        </span>
      )}
      <Out />
    </a>
  );
}

/**
 * Everything else about a product, on a sheet over the page. Where a small
 * window leaves the story out of the page, the sheet tells it (--story in
 * app/styles/stop.css).
 */
export function Details({ project }: { project: ShownProject }) {
  const { decisions, does } = NOTES[project.slug] ?? {};
  return (
    <Sheet id={`${project.slug}-details`} title={project.name} opener="All details">
      <dl className="sheet-facts">
        <div>
          <dt>My role</dt>
          <dd>{roleOf(project)}</dd>
        </div>
        {project.lead ? null : (
          <div>
            <dt>In numbers</dt>
            <dd>{project.metrics.map((metric) => `${metric.value} ${metric.label}`).join("; ")}</dd>
          </div>
        )}
        <div>
          <dt>{project.repo ? "The repository" : "My own commits"}</dt>
          <dd>
            {project.contributions.commits.toLocaleString("en-US")} commits, {project.contributions.prs.toLocaleString("en-US")} pull requests
          </dd>
        </div>
        <div>
          <dt>Runs on</dt>
          <dd>{project.stack.map((name) => name.replaceAll(" ", "\u00a0")).join(", ")}</dd>
        </div>
        {project.picture ? (
          <div>
            <dt>Picture from</dt>
            <dd>{longDate(project.picture.taken)}</dd>
          </div>
        ) : null}
      </dl>
      {project.lead ? (
        <section className="sheet-part sheet-story">
          <h4 className="display">The hard part</h4>
          <Story project={project} />
        </section>
      ) : null}
      {decisions ? (
        <section className="sheet-part">
          <h4 className="display">Decisions along the way</h4>
          <ul>
            {decisions.map(({ title, text }) => (
              <li key={title}>
                <b>{title}</b>
                {text}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {does?.map(({ name, items }) => (
        <section key={name} className="sheet-part">
          <h4 className="display">{name}</h4>
          <ul>
            {items.map((text) => (
              <li key={text}>
                <Highlight text={text} />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </Sheet>
  );
}
