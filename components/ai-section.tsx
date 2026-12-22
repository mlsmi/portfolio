import { AgentPipeline } from "@/components/agent-pipeline";
import { PROJECTS } from "@/lib/projects";
import { SITE } from "@/lib/site-config";
import { AI_GATES, AI_HIGHLIGHTS, AI_TOOLS } from "@/lib/skills";

const PRODUCTS = PROJECTS.map((project) => project.name);

/** How the work gets made: the claim, the pipeline running, the evidence. */
export function AiSection({ total }: { total: number }) {
  const year = `${(Math.floor(total / 1000) * 1000).toLocaleString("en-US")}+`;

  return (
    <section aria-labelledby="ai-heading" className="bg-surface">
      <div className="wrap py-24 sm:py-36">
        <div className="grid gap-x-12 gap-y-6 lg:grid-cols-12 lg:items-end">
          <h2 id="ai-heading" className="reveal display text-[clamp(3.75rem,11vw,10.5rem)] text-ink lg:col-span-8">
            AI-native, by default
          </h2>
          <p className="max-w-[48ch] text-lg leading-relaxed text-muted lg:col-span-4 lg:pb-2">
            One developer with a fleet of AI agents now outships a team. I work
            that way daily, and I build the pipelines and automations that let
            products run themselves.
          </p>
        </div>
        <div className="mt-16 sm:mt-24">
          <AgentPipeline tools={AI_TOOLS} gates={AI_GATES} hub={SITE.handle} products={PRODUCTS} />
        </div>
        <ul className="mt-20 grid gap-x-12 gap-y-12 sm:mt-28 lg:grid-cols-3">
          {AI_HIGHLIGHTS.map((highlight) => (
            <li key={highlight.title} className="border-t border-line-strong pt-6">
              <h3 className="display max-w-[17ch] text-[2.5rem] text-ink">{highlight.title}</h3>
              <p className="mt-5 text-base leading-relaxed text-muted">{highlight.body.replace("{year}", year)}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
