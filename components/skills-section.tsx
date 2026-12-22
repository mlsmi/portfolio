import { StackExplorer } from "@/components/stack-explorer";
import { PROJECTS } from "@/lib/projects";
import { SKILL_GROUPS, type SkillGroup } from "@/lib/skills";

const ENTRIES = PROJECTS.map(({ slug, name, stack }) => ({ slug, name, stack }));

function Group({ group }: { group: SkillGroup }) {
  return (
    <div className="border-t border-line-strong pt-6">
      <h3 className={`display text-ink ${group.featured ? "text-[clamp(2.75rem,5vw,4.5rem)]" : "text-[2rem]"}`}>
        {group.name}
      </h3>
      <ul className={`mt-5 ${group.featured ? "space-y-2.5 text-lg text-ink/85" : "space-y-2 text-[0.9375rem] text-muted"}`}>
        {group.items.map((item) => (
          <li key={item} className="leading-snug">
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function SkillsSection() {
  const featured = SKILL_GROUPS.filter((g) => g.featured);
  const rest = SKILL_GROUPS.filter((g) => !g.featured);

  return (
    <section id="stack" aria-labelledby="stack-heading" className="wrap py-24 sm:py-36">
      <div className="grid gap-x-12 gap-y-6 lg:grid-cols-12 lg:items-end">
        <h2 id="stack-heading" className="reveal display text-[clamp(3.75rem,11vw,10.5rem)] text-ink lg:col-span-8">
          Stack
        </h2>
        <p className="max-w-[44ch] text-lg leading-relaxed text-muted lg:col-span-4 lg:pb-2">
          Everything here is in production. Pick a product to see what it runs on.
        </p>
      </div>
      <div className="mt-12 sm:mt-16">
        <StackExplorer projects={ENTRIES} />
      </div>
      <div className="mt-24 grid gap-x-12 gap-y-14 lg:mt-32 lg:grid-cols-2">
        {featured.map((group) => (
          <Group key={group.name} group={group} />
        ))}
      </div>
      <div className="mt-16 grid gap-x-12 gap-y-14 sm:grid-cols-2 lg:grid-cols-3">
        {rest.map((group) => (
          <Group key={group.name} group={group} />
        ))}
      </div>
    </section>
  );
}
