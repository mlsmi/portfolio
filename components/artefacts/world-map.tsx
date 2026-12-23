import { ENEMIES, MAP } from "@/lib/cases";

/** Enemy levels run from 3 to 69; the map and the list share one scale. */
const heat = (level: number) => (level === 0 ? 0.1 : 0.14 + 0.86 * Math.pow(level / 69, 0.9));

/**
 * Alien Goats' world as its server holds it: 24 regions as boxes on a
 * 128 x 128 grid, brighter where the enemies are stronger, and the
 * enemies themselves.
 */
export function WorldMap() {
  return (
    <div className="artefact">
      <div className="artefact-head">
        <p className="artefact-title">The world as its server holds it, brighter where it is more dangerous</p>
      </div>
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
        <ol>
          {ENEMIES.map((enemy, i) => (
            <li key={enemy.name} data-key={i % 3 === 0 || i === ENEMIES.length - 1}>
              <i aria-hidden style={{ opacity: heat(enemy.level) }} />
              {enemy.name}
              <span>{enemy.level}</span>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
