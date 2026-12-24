import { PROJECTS } from "@/lib/projects";
import type { Rack } from "@/lib/skyline/racks";

/** A tool on the wall of the stack section. */
export type Tool = {
  name: string;
  /** What it does in one of the products, read in that product's repository. */
  does: string;
  /** The products that run on it, by their place in PROJECTS. */
  in: number[];
};

const DOES: Array<[name: string, does: string]> = [
  ["Next.js", "Ilusalong24 prerenders 9,600 routes with it on every build. This page runs on it too."],
  ["React", "Every interface above, this page included. Only the city is plain WebGL2."],
  ["Supabase", "All but AirdropStop, which needs no database: its repository is the CMS."],
  ["PostgreSQL", "In Alien Goats a drop leaves its owner’s record first, and only then lies on the ground."],
  ["TypeScript", "Everything I built alone."],
  ["Node.js", "The content pipelines, and the world that Alien Goats’ players share."],
  ["GitHub Actions", "Every Monday it holds the texts of Ilusalong24 against its live data."],
  ["Claude", "For buybitcoinsmart one model writes and another refutes. What does not hold up goes."],
  ["Tailwind CSS", "Five of the six I built alone, and this page."],
  ["Zod", "In aiwizard nothing a model sends back is saved before its shape is checked."],
  ["Playwright", "It plays Mars Rally in a real browser, and tests this page the same way."],
  ["Vercel AI SDK", "One way to call Claude, DeepSeek, Grok and Mistral."],
  ["Three.js", "Both games: the roads of Mars and the valley of Alien Goats."],
  ["Colyseus", "It keeps eight rovers in one race, and 64 players in one valley."],
  ["ElevenLabs", "It speaks Mars Rally’s co-\u2060driver: 217 lines in 497 takes."],
];

/** The wall: what the most products run on first. The rest is on the section's sheet, by field. */
export const TOOLS: Tool[] = DOES.map(([name, does]) => ({
  name,
  does,
  in: PROJECTS.flatMap((p, i) => (p.stack.includes(name) ? [i] : [])),
})).sort((a, b) => b.in.length - a.in.length);

/** Each product's tools as a rack of the city (lib/skyline/racks.ts): a floor for every one on the wall, the most used lowest, and how many it has besides. */
export const racksOf = (stacks: string[][]): Rack[] =>
  stacks.map((stack) => {
    const floors = TOOLS.flatMap((tool, floor) => (stack.includes(tool.name) ? [floor] : []));
    return { floors, besides: stack.length - floors.length };
  });
