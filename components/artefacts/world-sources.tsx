import Image from "next/image";

import { Pick } from "@/components/pick";
import { COUNTRIES } from "@/lib/cases";

const QUOTED = COUNTRIES.filter((country) => country.source).length;

/**
 * buybitcoinsmart: which countries' tax guides quote an official source. In
 * the city they are lit on a globe; the page without it has the same map
 * laid flat (app/drawings/world.svg).
 */
export function WorldSources() {
  return (
    <div className="sources">
      <Image
        src="/drawings/world.svg"
        alt={`A map of the world in small cells. ${QUOTED} of ${COUNTRIES.length} countries are lit.`}
        width={180}
        height={72}
        unoptimized
        className="if-plain"
      />
      <dl className="kinds">
        <div data-kind="lit" data-world-pick="globe:1">
          <dt>
            <Pick first>countries with an official source</Pick>
          </dt>
          <dd className="display">{QUOTED}</dd>
        </div>
        <div data-kind="dark" data-world-pick="globe:0">
          <dt>
            <Pick>where none was found</Pick>
          </dt>
          <dd className="display">{COUNTRIES.length - QUOTED}</dd>
        </div>
      </dl>
    </div>
  );
}
