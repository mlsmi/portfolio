import { NewTab } from "@/components/arrows";
import Image from "next/image";

import { Pick } from "@/components/pick";
import { ENEMIES, MAP, levelLight } from "@/lib/cases";
import { MAP_URL } from "@/lib/facts";

/**
 * Alien Goats' world as its server holds it, and who lives there. In the
 * city the map is a model (lib/skyline/pieces.ts), and pointing at an
 * enemy lights the places it lives in (data-world-pick). The page without
 * the city has it flat (app/drawings/bay.svg).
 */
export function WorldMap() {
  return (
    <div className="worldmap">
      <Image
        src="/drawings/bay.svg"
        alt="Map of the game world: 24 regions around the San Francisco Bay, with three bosses"
        width={MAP.size}
        height={MAP.size}
        unoptimized
        className="worldmap-flat"
      />
      <div className="enemies">
        <p>
          <a href={MAP_URL} target="_blank" rel="noopener noreferrer" className="link">
            The game&rsquo;s own map
            <NewTab />
          </a>
          , 128 by 128 tiles, with every building at its height.{" "}
          <span className="if-flying">Pick one of its {ENEMIES.length} enemies to see where it lives. </span>The number is its&nbsp;level.
        </p>
        <ol data-world-dry>
          {ENEMIES.map((enemy, i) => (
            <li key={enemy.name} data-world-pick={`valley:${i}`}>
              <Pick first={i === 0} className="enemy">
                <i aria-hidden style={{ opacity: levelLight(enemy.level) }} />
                <span>{enemy.name}</span>{" "}
                <b>
                  <span className="sr-only">level </span>
                  {enemy.level}
                </b>
              </Pick>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
