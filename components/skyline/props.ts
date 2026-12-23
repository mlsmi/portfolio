import { ENEMIES, MAP, RUN } from "@/lib/cases";
import runPath from "@/lib/cases/run-path.json";
import valley from "@/lib/cases/valley.json";
import type { Tower } from "@/lib/skyline/camera";
import { plotPiece, roadPiece, valleyPiece, wheelPiece } from "@/lib/skyline/pieces";

import type { Pieces } from "./scenes";

/** Metres of the rally stage to one unit of the city, and how much its climbs are raised. */
const ROAD = { metres: 47.6, lift: 1.6 };

/**
 * The set pieces, built from the products' own data. `wide` lays the run
 * out from left to right, and has room for a thread of light beside the
 * last words; on a narrow window that ends under them.
 */
export function buildPieces(world: HTMLElement, wide: boolean, towers: Tower[]): Pieces {
  const tallest = Math.max(...towers.map((tower) => tower.height));
  const [pages = 0, routes = 0, crons = 0] = (world.querySelector<HTMLElement>("[data-world-screen='wheel']")?.dataset.scale ?? "")
    .split(",")
    .map((n) => Number(n) || 0);
  return {
    run: roadPiece(runPath, RUN.ms / 1000, { ...ROAD, upright: !wide }),
    wheel: wheelPiece({ pages, routes, crons }),
    valley: valleyPiece(
      valley,
      ENEMIES.map((enemy) => enemy.level),
      MAP.spawn,
    ),
    plot: plotPiece(tallest, wide ? tallest : 3),
  };
}
