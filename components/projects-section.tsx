import { ProjectCard } from "@/components/project-card";
import { ProjectStage } from "@/components/project-stage";
import { StageDeck } from "@/components/stage-deck";
import { TerminalReceipts } from "@/components/terminal-receipts";
import type { ShownProject } from "@/lib/live";
import { SNAPSHOT } from "@/lib/live/keys";

const MONTH = new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric", timeZone: "UTC" });

/**
 * Projects with their numbers resolved (lib/live): an opening statement
 * with the receipts terminal, the lead projects as full-screen stages,
 * then the rest as cards.
 */
export function ProjectsSection({ projects, contributionsLive }: { projects: ShownProject[]; contributionsLive: boolean }) {
  const leads = projects.filter((p) => p.lead);
  const rest = projects.filter((p) => !p.lead);

  return (
    <section id="work" aria-labelledby="work-heading">
      <div className="wrap pb-24 sm:pb-32">
        <h2 id="work-heading" className="reveal display max-w-[11ch] text-[clamp(3.75rem,13vw,13rem)] text-ink">
          Eight products in production
        </h2>
        <div className="mt-12 grid items-start gap-10 sm:mt-16 lg:grid-cols-12 lg:gap-12">
          <div className="max-w-[60ch] text-lg leading-relaxed text-muted lg:col-span-5">
            <p className="text-ink">
              Six built solo, end to end. AI Angels and its admin dashboard:
              engineering lead of a three-person team.
            </p>
            <p className="mt-4 text-base leading-relaxed">
              Commit and PR counts come from GitHub
              {contributionsLive ? ", refreshed daily" : ` (${MONTH.format(new Date(SNAPSHOT.date))})`}: full
              repo history for my solo projects, agent commits included; my own
              share on the AI Angels team repos.
            </p>
          </div>
          <div className="min-w-0 lg:col-span-7">
            <TerminalReceipts projects={projects} />
          </div>
        </div>
      </div>
      <StageDeck>
        {leads.map((project, i) => (
          <ProjectStage key={project.slug} project={project} index={i} />
        ))}
      </StageDeck>
      <div className="relative border-t border-line-strong bg-bg py-24 sm:py-32">
        <div className="wrap grid gap-6 md:grid-cols-2 lg:gap-8">
          {rest.map((project) => (
            <ProjectCard key={project.slug} project={project} />
          ))}
        </div>
      </div>
    </section>
  );
}
