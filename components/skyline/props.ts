import { COUNTRIES, ENEMIES, IMPORT, MAP, REVIEW, RUN, TOWNS, WORLD } from "@/lib/cases";
import { HAUNTS } from "@/lib/cases/haunts";
import runPath from "@/lib/cases/run-path.json";
import valley from "@/lib/cases/valley.json";
import { WORDS } from "@/lib/failover";
import type { Tower } from "@/lib/skyline/camera";
import { cablePiece } from "@/lib/skyline/cable";
import { boardFor, boardPiece, signOf } from "@/lib/skyline/dots";
import { globePiece } from "@/lib/skyline/globe";
import { importField } from "@/lib/skyline/import-field";
import { plotPiece, roadPiece, valleyPiece, wheelPiece } from "@/lib/skyline/pieces";
import { replyTower } from "@/lib/skyline/reply-tower";
import { reviewRings } from "@/lib/skyline/rings";

import { BOARD, GLOBE, type Pieces, footOf, screenAt } from "./scenes";

/** Metres of the rally stage to one unit of the city, and how much its climbs are raised. */
const ROAD = { metres: 47.6, lift: 1.6 };

/** The towns' signs, the board they fit on, and how high that is in the city. */
export const SIGNS = TOWNS.map(signOf);
export const DOTS = boardFor(SIGNS);
export const BOARD_HIGH = (BOARD.width * DOTS.rows) / DOTS.columns;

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
      HAUNTS.map((haunt) => haunt.at),
    ),
    plot: plotPiece(tallest, wide ? tallest : 3),
    cable: cablePiece(footOf(admin), footOf(chat, 0.52), crons),
    globe: globePiece(
      WORLD,
      COUNTRIES.map((country) => !!country.source),
      GLOBE.radius,
    ),
    rings: reviewRings(REVIEW, { rings: 8, inner: 2.2, step: 0.78 }),
    board: boardPiece(BOARD.width, BOARD_HIGH, BOARD.foot),
  };
}
