import type { Town } from "@/lib/skyline/dots";
import type { World } from "@/lib/skyline/globe";

import countries from "./countries.json";
import globe from "./globe.json";
import runTape from "./run-tape.json";

/**
 * The data behind the drawings under each product's screen
 * (components/artefacts/). All of it was read out of the products' own
 * repositories on 23 December 2026; the comments say where.
 */

/** Runs of ticks, as [first tick, how many]. */
type Runs = Array<[number, number]>;

/**
 * Mars Rally: one of the developer's own runs, stage 6 reversed, as the
 * game records it (public/js/sim-tape.js). One checksum of the whole
 * physics state travels along per second.
 */
export const RUN = {
  ...(runTape as unknown as {
    ticks: number;
    ms: number;
    bytes: number;
    runs: Record<"throttle" | "brake" | "left" | "right" | "handbrake", Runs>;
  }),
  checksums: 132,
};

/** AI Angels: what else stands behind a message, from the product's own feature list. */
export const MESSAGE_PARTS = [
  { name: "Access", what: "One server-side check sets every limit" },
  { name: "Voice", what: "Deepgram, ElevenLabs and realtime calls" },
  { name: "Memory", what: "Facts kept from every turn, a profile every night" },
];

/** The admin's companion generator: two cron lanes. How many blocks, and how fast they run, is only drawn. */
export const LANES = [
  { key: "quick", name: "Quick lane", steps: ["Casting", "Reference images", "Photos"], blocks: 14, seconds: 9 },
  { key: "slow", name: "Slow lane", steps: ["Video"], blocks: 2, seconds: 26 },
];

/** aiwizard: the import run of 21 October 2026, tool by tool, from the log it wrote. */
export const IMPORT = {
  date: "2026-10-21",
  found: 1197,
  parts: [
    { key: "published", count: 495, label: "Published", why: "written and checked" },
    { key: "copied", count: 5, label: "Copied", why: "ten words in a row from a source" },
    { key: "empty", count: 46, label: "Not read", why: "dead, near empty, or never names the tool" },
    { key: "known", count: 382, label: "Not new", why: "a duplicate, or no site of its own" },
    { key: "later", count: 269, label: "Over the limit", why: "a run writes 500 at most" },
  ],
} as const;

/** Alien Goats: every enemy and its combat level (lib/valley, world version 8). */
export const ENEMIES: Array<{ name: string; level: number }> = [
  { name: "Startup Intern", level: 3 },
  { name: "Hero Trainee", level: 5 },
  { name: "Rest-and-Vester", level: 5 },
  { name: "Growth Hacker", level: 10 },
  { name: "Bitcoin Evangelist", level: 10 },
  { name: "Hooli Brogrammer", level: 10 },
  { name: "Crypto Degen", level: 15 },
  { name: "Crossfit Techbro", level: 20 },
  { name: "VC Associate", level: 24 },
  { name: "Prompt Engineer", level: 27 },
  { name: "Angel Investor", level: 37 },
  { name: "AGI Doomer", level: 44 },
  { name: "Staff Engineer", level: 56 },
  { name: "The Board Member", level: 69 },
];

/** How bright a level is, of 3 to 69: the map and the list of who lives there share one scale. */
export const levelLight = (level: number) => (level === 0 ? 0.1 : 0.14 + 0.86 * Math.pow(level / 69, 0.9));

/** Its map: 24 regions on 128 x 128 tiles, as [x0, y0, x1, y1, top enemy level]. First match wins. */
export const MAP = {
  size: 128,
  water: [
    [0, 0, 7, 127],
    [8, 8, 73, 19],
    [45, 0, 73, 7],
    [74, 0, 99, 49],
    [100, 0, 127, 7],
    [100, 50, 127, 88],
  ],
  regions: [
    [45, 42, 52, 48, 24],
    [16, 2, 22, 23, 44],
    [82, 6, 98, 22, 69],
    [74, 34, 99, 39, 0],
    [70, 18, 76, 49, 20],
    [94, 94, 122, 122, 69],
    [12, 90, 31, 118, 56],
    [64, 88, 88, 106, 56],
    [8, 0, 44, 7, 44],
    [12, 20, 34, 29, 20],
    [12, 30, 46, 41, 44],
    [8, 20, 11, 118, 20],
    [12, 42, 23, 56, 10],
    [46, 20, 69, 41, 24],
    [100, 8, 127, 30, 56],
    [100, 31, 127, 49, 15],
    [59, 50, 75, 59, 20],
    [33, 89, 56, 111, 10],
    [24, 42, 32, 54, 20],
    [34, 42, 52, 56, 10],
    [10, 60, 31, 76, 37],
    [34, 62, 52, 82, 27],
    [60, 50, 99, 87, 44],
    [8, 119, 127, 127, 56],
  ],
  /** What the game calls them, in the same order. */
  names: [
    "Famous VC Coffee Shop",
    "Golden Gate Bridge",
    "Alcatraz",
    "Bay Bridge",
    "The Embarcadero",
    "The Infinite Loop",
    "The Data Center",
    "Big Tech Campus",
    "Marin Headlands",
    "The Presidio",
    "Golden Gate Park",
    "Ocean Beach",
    "The Sunset",
    "SoMa",
    "Berkeley Labs",
    "Oakland Docks",
    "Draper University",
    "Hooli",
    "Dolores Park",
    "Mission District",
    "Sand Hill Road",
    "Stanford",
    "The Baylands",
    "Los Altos Hills",
  ],
  /** Where the three bosses stand. */
  bosses: [
    [89, 11],
    [85, 15],
    [108, 108],
  ],
  spawn: [42, 50],
} as const;

/**
 * buybitcoinsmart: all 232 countries it covers, and the site its tax guide
 * quotes where research found an official source (content/taxes, first
 * source of each). The others say that none was found
 * (data/tax-research/coverage.md).
 */
export const COUNTRIES: Array<{ name: string; source?: string }> = (countries as string[][]).map(([name, source]) => ({ name, source }));

/** Their land in cells of two degrees, from Natural Earth's shapes (public domain). Every one of them has at least one. */
export const WORLD: World = globe;

/**
 * AirdropStop: what a reviewer that is told only to find faults made of the
 * drafts another model had written (data/airdrop-pipeline): 483 passed, 370
 * of them only once a blocking fault was fixed, and 76 were held back.
 */
export const REVIEW = { clean: 113, fixed: 370, held: 76 } as const;

/** The same site's gap: first commit, the day of the one copy that was left (read in a page cache about 615 days later), and the day its pages were recovered. */
export const COMEBACK = [
  { when: "July 2024", what: "first built" },
  { when: "February 2025", what: "the last copy" },
  { when: "October 2026", what: "recovered" },
] as const;

/** buybitcoinsmart: a build that reported success, and what it had left out (its content log, 2026). */
export const VANISHED = { pages: 5217, lost: 4112 } as const;

/** Ilusalong24: "in this town", as stored by hand (lib/seo-content.ts, lib/i18n/taxonomy), and the names they start from. */
export const TOWNS: Town[] = [
  { name: "Tallinn", et: "Tallinnas", ruName: "Таллинн", ru: "в Таллинне", fiName: "Tallinna", fi: "Tallinnassa" },
  { name: "Tartu", et: "Tartus", ruName: "Тарту", ru: "в Тарту", fiName: "Tartto", fi: "Tartossa" },
  { name: "Narva", et: "Narvas", ruName: "Нарва", ru: "в Нарве", fiName: "Narva", fi: "Narvassa" },
  { name: "Otepää", et: "Otepääl", ruName: "Отепя", ru: "в Отепя", fiName: "Otepää", fi: "Otepäällä" },
];

/**
 * What agents got wrong, and what caught it. Sources, in order, all in the
 * products' own repositories: how the co-driver's takes were checked;
 * aiwizard's record of a refresh of 135 reviews on 11 December 2026 (118
 * written, 12 without a page to read, 5 held back for their prices);
 * Ilusalong24's address audit of 11 November 2026; buybitcoinsmart's log of
 * its tax guides. They stand in the order of their products' squares, so
 * that no line crosses another.
 */
export const CATCHES: Array<{ product: string; said: string; claim: string; caught: string; what: string }> = [
  {
    product: "Mars Rally",
    said: "Mars Rally’s voice generator said",
    claim: "501 voice\u00a0takes, recorded.",
    caught: "my speech check",
    what: "Nobody listens to 501 takes, so it wrote down what it heard. Four said something other than the script. They were thrown out and recorded again.",
  },
  {
    product: "aiwizard",
    said: "aiwizard’s reviewer said",
    claim: "These are the prices.",
    caught: "my price check",
    what: "In five of 135 reviews the pricing held a number from no page the model had read. None of the five went live. My rule: no source, no\u00a0price.",
  },
  {
    product: "Ilusalong24",
    said: "Ilusalong24’s audit agent said",
    claim: "Unpublish these three salon branches.",
    caught: "me",
    what: "All three exist, so they stayed. My rule since: a second address is not a move unless the salon’s own site says so.",
  },
  {
    product: "buybitcoinsmart",
    said: "buybitcoinsmart’s agents said",
    claim: "24 tax guides, fact\u00a0checked.",
    caught: "an agent I told to refute",
    what: "It struck out 117 claims that the first check had let through. My rule: what no official page supports is deleted, not reworded.",
  },
];

/**
 * Tests and checks in the six solo products' repositories, counted on 24
 * December 2026: test cases for Mars Rally (tests/, with the checks of its
 * smoke run), aiwizard, Ilusalong24 and AirdropStop (with its lettered
 * content rules), assertions for Alien Goats (scripts/test-*.ts), content
 * rules for buybitcoinsmart (scripts/validate-content.ts and rules/).
 */
export const CHECKS: Array<{ product: string; count: number; what: string }> = [
  { product: "Mars Rally", count: 1935, what: "tests, from physics to browser" },
  { product: "aiwizard", count: 1552, what: "test cases" },
  { product: "Ilusalong24", count: 661, what: "test cases" },
  { product: "Alien Goats", count: 274, what: "map and rule checks" },
  { product: "buybitcoinsmart", count: 222, what: "rules the content has to pass" },
  { product: "AirdropStop", count: 152, what: "tests and content rules" },
];
