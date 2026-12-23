import { SITE } from "@/lib/site-config";

/** What anyone can open to check the page against. */
export const OPEN_TO_ANYONE = [
  { label: "This page's code and tests", url: SITE.sourceUrl },
  { label: "Mars Rally's physics", url: "https://marsrallychampionship.com/js/sim-physics.js" },
  { label: "How agents and I built it", url: "https://marsrallychampionship.com/blog/how-i-built-a-3d-rally-game-with-ai-coding-agents" },
  { label: "Alien Goats' whole map", url: "https://www.aliengoatsinvasion.com/map" },
];

/** What a recruiter filters by; on the front page and in the brief. */
export const OPEN_TO = [
  { label: "Open to", value: "Full-time roles and project contracts" },
  { label: "Track record", value: `Actively shipping since ${SITE.activeSince}` },
  { label: "Working", value: `EU hours, remote from ${SITE.location}`, clock: true },
] as const satisfies ReadonlyArray<{ label: string; value: string; clock?: true }>;
