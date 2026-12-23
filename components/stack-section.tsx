import { StackWall } from "@/components/stack-wall";
import { PROJECTS } from "@/lib/projects";
import { SKILL_GROUPS } from "@/lib/skills";

const PRODUCTS = PROJECTS.map(({ slug, name, stack }) => ({ slug, name, stack }));

export function StackSection() {
  return (
    <section id="stack" data-solid aria-labelledby="stack-heading" className="solid stack">
      <div className="wrap">
        <div className="stack-head">
          <h2 id="stack-heading" className="display">
            Stack
          </h2>
          <div>
            <p>Everything here runs in production. Pick a product to see its share.</p>
            <button type="button" popoverTarget="skills" className="button">
              All skills, by field
            </button>
          </div>
        </div>
        <StackWall products={PRODUCTS} />
      </div>
      <div id="skills" popover="auto" role="dialog" aria-labelledby="skills-heading" className="sheet">
        <div className="sheet-head">
          <h3 id="skills-heading" className="display">
            Skills, by field
          </h3>
          <button type="button" popoverTarget="skills" popoverTargetAction="hide" className="button">
            Close
          </button>
        </div>
        <dl className="skills">
          {SKILL_GROUPS.map((group) => (
            <div key={group.name}>
              <dt className="display">{group.name}</dt>
              <dd>
                <ul>
                  {group.items.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
