import type { ShownProject } from "@/lib/live";

/** Pieces shared by the lead stages and the project cards. */

export function host(url: string): string {
  return new URL(url).host.replace(/^www\./, "");
}

/** The "Label" of a "Label: detail" highlight, or null when it has none. */
export function labelOf(text: string): string | null {
  const i = text.indexOf(": ");
  return i > 0 && i <= 48 ? text.slice(0, i) : null;
}

/** "Label: detail" highlights get the label in ink so long lists scan. */
export function Highlight({ text }: { text: string }) {
  const label = labelOf(text);
  if (!label) return <>{text}</>;
  return (
    <>
      <span className="text-ink">{label}:</span> {text.slice(label.length + 2)}
    </>
  );
}

export function Metrics({ project, large }: { project: ShownProject; large?: boolean }) {
  return (
    <dl className={large ? "space-y-4" : "space-y-3"}>
      {project.metrics.map((metric) => (
        <div
          key={metric.label}
          className={`grid items-baseline gap-x-4 ${large ? "grid-cols-[7.25rem_1fr]" : "grid-cols-[5.5rem_1fr]"}`}
        >
          <dt className="sr-only">{metric.label}</dt>
          <dd className={`display text-ink ${large ? "text-[2.375rem]" : "text-[1.75rem]"}`}>{metric.value}</dd>
          <dd className="text-sm leading-snug text-muted">{metric.label}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Receipts({ project }: { project: ShownProject }) {
  return (
    <p className="nums text-xs text-ink">
      {project.contributions.commits.toLocaleString("en-US")} commits ·{" "}
      {project.contributions.prs.toLocaleString("en-US")} PRs
    </p>
  );
}

export function TechList({ project }: { project: ShownProject }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1" aria-label="Technology">
      {project.stack.map((tech) => (
        <li key={tech} className="font-mono text-xs text-muted">
          {tech}
        </li>
      ))}
    </ul>
  );
}
