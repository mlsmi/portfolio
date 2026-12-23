import { monthYear } from "@/lib/github/calendar";
import { PROJECTS } from "@/lib/projects";
import { SITE } from "@/lib/site-config";
import { numberWord } from "@/lib/words";

/** The products built alone have no role of their own; their repositories say since when. */
const SOLO = PROJECTS.filter((project) => !project.role).flatMap((project) => project.since ?? []);
const LED = PROJECTS.length - SOLO.length;
const YEAR = SOLO.sort()[SOLO.length - 1].slice(0, 4);
const inWords = (n: number) => numberWord(n).toLowerCase();

/** The physics that browser and server share, and the map a world is built from, as the games serve them. */
export const PHYSICS_URL = "https://marsrallychampionship.com/js/sim-physics.js";
export const MAP_URL = "https://www.aliengoatsinvasion.com/map";

/** What anyone can open to check the page against. */
export const OPEN_TO_ANYONE = [
  { label: "This page’s code and tests", url: SITE.sourceUrl },
  { label: "Mars Rally’s physics", url: PHYSICS_URL },
  { label: "How agents and I built it", url: "https://marsrallychampionship.com/blog/how-i-built-a-3d-rally-game-with-ai-coding-agents" },
  { label: "Alien Goats’ whole map", url: MAP_URL },
];

/** What a recruiter filters by; on the front page and in the brief. */
export const OPEN_TO = [
  { label: "Open to", value: "Full-time roles and project contracts" },
  {
    label: "Track record",
    value: `${numberWord(SOLO.length)} products built solo since ${monthYear(SOLO[0])}, ${inWords(SOLO.filter((since) => since.startsWith(YEAR)).length)} of them begun in ${YEAR}. ${numberWord(LED)} more as lead of a team of\u00a0three`,
  },
  // Google Search Console, and 28 questions about rally, racing games and Mars put to ChatGPT with its web search on.
  { label: "Found on", value: "Google: ~4,000 clicks a day for AI\u00a0Angels. ChatGPT: Mars\u00a0Rally’s pages cited in 14\u00a0of\u00a028 answers on racing and Mars (December\u00a02026)" },
  { label: "Working", value: `EU hours, remote from ${SITE.location}`, clock: true },
] as const satisfies ReadonlyArray<{ label: string; value: string; clock?: true }>;
