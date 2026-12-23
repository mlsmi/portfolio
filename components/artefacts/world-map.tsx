import { Pick } from "@/components/pick";
import { ENEMIES, MAP } from "@/lib/cases";
import { MAP_URL } from "@/lib/facts";

/** Enemy levels run from 3 to 69; the map and the list share one scale. */
const heat = (level: number) => (level === 0 ? 0.1 : 0.14 + 0.86 * Math.pow(level / 69, 0.9));

/**
 * Alien Goats' world as its server holds it, and who lives there. In the
 * city the map is a model (lib/skyline/pieces.ts), and pointing at an
 * enemy lights the places it lives in (data-world-pick). Here it is flat:
 * 24 regions as boxes on a 128 x 128 grid, brighter where the enemies are
 * stronger.
 */
export function WorldMap() {
  return (
    <div className="worldmap">
      <svg
        viewBox={`0 0 ${MAP.size} ${MAP.size}`}
        shapeRendering="crispEdges"
        role="img"
        aria-label="Map of the game world: 24 regions around the San Francisco Bay, with three bosses"
      >
        <rect width={MAP.size} height={MAP.size} fill="rgb(148 163 184 / 0.1)" />
        {MAP.water.map(([x0, y0, x1, y1]) => (
          <rect key={`${x0},${y0}`} x={x0} y={y0} width={x1 - x0 + 1} height={y1 - y0 + 1} fill="#070b14" />
        ))}
        {/* Regions overlap and the first match wins, so the first is drawn last. */}
        {[...MAP.regions].reverse().map(([x0, y0, x1, y1, level]) => (
          <g key={`${x0},${y0}`}>
            <rect x={x0} y={y0} width={x1 - x0 + 1} height={y1 - y0 + 1} fill="#070b14" />
            <rect
              x={x0 + 0.4}
              y={y0 + 0.4}
              width={x1 - x0 + 0.2}
              height={y1 - y0 + 0.2}
              fill="var(--accent)"
              opacity={heat(level).toFixed(2)}
            />
          </g>
        ))}
        {MAP.bosses.map(([x, y]) => (
          <rect key={`${x},${y}`} x={x - 1.5} y={y - 1.5} width={4} height={4} fill="var(--ink)" stroke="#070b14" className="worldmap-boss" />
        ))}
      </svg>
      <div className="enemies">
        <p>
          <a href={MAP_URL} target="_blank" rel="noopener noreferrer" className="link">
            The game&rsquo;s own map
          </a>
          , 128 by 128 tiles, with every building at its height.{" "}
          <span className="if-flying">Pick one of its {ENEMIES.length} enemies to see where it lives. </span>The number is its&nbsp;level.
        </p>
        <ol data-world-dry>
          {ENEMIES.map((enemy, i) => (
            <li key={enemy.name} data-world-pick={`valley:${i}`}>
              <Pick first={i === 0} className="enemy">
                <i aria-hidden style={{ opacity: heat(enemy.level) }} />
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
