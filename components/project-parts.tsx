import { longDate } from "@/lib/github/calendar";
import type { ShownProject } from "@/lib/live";

/** Pieces shared by the stops and the trio. */

export function host(url: string): string {
  return new URL(url).host.replace(/^www\./, "");
}

/** The "Label" of a "Label: detail" highlight, or null when it has none. */
function labelOf(text: string): string | null {
  const i = text.indexOf(": ");
  return i > 0 && i <= 48 ? text.slice(0, i) : null;
}

/** A full sentence, and "Label: detail" gets its label in ink so long lists scan. */
function Highlight({ text: words }: { text: string }) {
  const text = /[.!?]$/.test(words) ? words : `${words}.`;
  const label = labelOf(text);
  if (!label) return <>{text}</>;
  return (
    <>
      <span className="font-medium text-ink">{label}.</span> {text.charAt(label.length + 2).toUpperCase() + text.slice(label.length + 3)}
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

export function Visit({ project }: { project: ShownProject }) {
  if (!project.url) return null;
  return (
    <a href={project.url} target="_blank" rel="noopener noreferrer" className="button button-solid">
      {project.visit ?? `Visit ${host(project.url)}`}
      <svg aria-hidden viewBox="0 0 12 12" className="size-3">
        <path d="M2 10 10 2M4 2h6v6" fill="none" stroke="currentColor" strokeWidth="1.6" />
      </svg>
    </a>
  );
}

/**
 * Everything else about a product, on a sheet over the page. A native
 * popover: it opens without JS, closes with Escape or a press outside, and
 * its text is in the server HTML.
 */
export function Details({ project }: { project: ShownProject }) {
  const id = `${project.slug}-details`;
  return (
    <>
      <button type="button" popoverTarget={id} className="button">
        All details
      </button>
      <div id={id} popover="auto" className="sheet" aria-labelledby={`${id}-name`} role="dialog">
        <div className="sheet-head">
          <h3 id={`${id}-name`} className="display">
            {project.name}
          </h3>
          <button type="button" popoverTarget={id} popoverTargetAction="hide" className="button sheet-close">
            Close
          </button>
        </div>
        <p className="mt-4 text-base leading-relaxed text-muted">{project.pitch}</p>
        <dl className="sheet-facts">
          <div>
            <dt>My role</dt>
            <dd>{project.role ?? "Built solo, end to end"}</dd>
          </div>
          <div>
            <dt>{project.repo ? "The repository" : "My own commits"}</dt>
            <dd>
              {project.contributions.commits.toLocaleString("en-US")} commits, {project.contributions.prs.toLocaleString("en-US")} pull
              requests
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
        {project.highlights ? (
          <ul className="sheet-list">
            {project.highlights.map((h) => (
              <li key={h}>
                <Highlight text={h} />
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </>
  );
}
