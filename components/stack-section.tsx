import { Sheet } from "@/components/sheet";
import { StackWall } from "@/components/stack-wall";
import { PROJECTS } from "@/lib/projects";
import { SKILL_GROUPS } from "@/lib/skills";
import { writtenDown } from "@/lib/skyline/racks";
import { TOOLS, racksOf } from "@/lib/stack";

const PRODUCTS = PROJECTS.map(({ slug, name, short, stack }) => ({ slug, name: short ?? name, stack }));

/** What the products are built with: a wall of tools, and a rack of them for each product. */
export function StackSection() {
  return (
    <section id="stack" data-beat="stack" aria-labelledby="stack-heading" className="beat stack">
      <div data-pin className="pin stack-pin">
        <div className="wrap stack-wrap">
          <div className="stack-head beat-copy cascade front">
            <h2 id="stack-heading" className="display scene-title herald">
              Stack
            </h2>
            <p className="scene-text">The lower a tool, the more of the eight stand on it.</p>
            <div className="stack-all">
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
          <StackWall tools={TOOLS} products={PRODUCTS} racks={writtenDown(racksOf(PRODUCTS.map(({ stack }) => stack)))} />
        </div>
      </div>
    </section>
  );
}
