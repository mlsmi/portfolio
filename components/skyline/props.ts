import { ENEMIES, IMPORT, MAP, RUN } from "@/lib/cases";
import runPath from "@/lib/cases/run-path.json";
import valley from "@/lib/cases/valley.json";
import { WORDS } from "@/lib/failover";
import type { Tower } from "@/lib/skyline/camera";
import { cablePiece } from "@/lib/skyline/cable";
import { importField } from "@/lib/skyline/import-field";
import { plotPiece, roadPiece, valleyPiece, wheelPiece } from "@/lib/skyline/pieces";
import { replyTower } from "@/lib/skyline/reply-tower";

import { type Pieces, footOf, screenAt } from "./scenes";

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
  // The tower stands over its product's screen, as many windows as the page says it has companions.
  const screens = Array.from(world.querySelectorAll<HTMLElement>("[data-world-screen]"));
  const chat = Math.max(0, screens.findIndex((el) => el.closest("[data-world-piece='tower']")));
  const admin = Math.max(0, screens.findIndex((el) => el.dataset.worldScreen === "wheel"));
  const { width: across, height: up } = screens[chat].getBoundingClientRect();
  const count = Number(world.querySelector<HTMLElement>("[data-world-piece='tower']")?.dataset.count) || 1;
  return {
    run: roadPiece(runPath, RUN.ms / 1000, { ...ROAD, upright: !wide }),
    tower: replyTower({ count, words: WORDS, ...screenAt(chat, across ? up / across : 0.4) }),
    field: importField(IMPORT.parts, wide ? { rows: 20, room: 2 } : { rows: 40, room: 0.7 }),
    wheel: wheelPiece({ pages, routes, crons }),
    valley: valleyPiece(
      valley,
      ENEMIES.map((enemy) => enemy.level),
      MAP.spawn,
    ),
    plot: plotPiece(tallest, wide ? tallest : 3),
    cable: cablePiece(footOf(admin), footOf(chat, 0.52), crons),
  };
}
