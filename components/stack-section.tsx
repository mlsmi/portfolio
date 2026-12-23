import { Sheet } from "@/components/sheet";
import { StackWall } from "@/components/stack-wall";
import { PROJECTS } from "@/lib/projects";
import { SKILL_GROUPS } from "@/lib/skills";

const PRODUCTS = PROJECTS.map(({ slug, name, short, stack }) => ({ slug, name: short ?? name, stack }));

/** What the products run on, over the row of their screens. */
export function StackSection() {
  return (
    <section id="stack" data-beat="stack" aria-labelledby="stack-heading" className="beat stack">
      <div data-pin className="pin stack-pin">
        <div className="wrap stack-wrap">
          <div className="stack-head beat-copy cascade front">
            <h2 id="stack-heading" className="display scene-title herald">
              Stack
            </h2>
            <p className="scene-text">Everything here runs in production. The bigger the word, the more of the eight run on it.</p>
            <div>
              <Sheet id="skills" title="Skills, by field" opener="All skills, by field">
                {SKILL_GROUPS.map((group) => (
                  <section key={group.name} className="sheet-part">
                    <h4 className="display">{group.name}</h4>
                    <ul>
                      {group.items.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  </section>
                ))}
              </Sheet>
            </div>
          </div>
          <StackWall products={PRODUCTS} />
        </div>
      </div>
    </section>
  );
}
