import type { LiveKey } from "@/lib/live/keys";

/**
 * A static fact (`value`) or a live number (`live`, refreshed from the
 * project's own site by lib/live). Labels may carry `{key}` tokens, filled
 * with live numbers the same way.
 */
export type ProjectMetric = { label: string; value?: string; live?: LiveKey };

/**
 * The picture a project is shown with, in public/projects/<slug>.webp. To
 * replace one, overwrite that file and update this line: its size, the day
 * it was taken and, if only a part should show, `crop` as fractions of the
 * picture: x, y, width, height. The screen takes the shape of that part.
 * The day is also in the picture's address, so a new one needs a new day.
 * `tall` is a smaller part for phones, where the other would be too small
 * to read. `gain` brightens a dark one (1 leaves it as it is). `dated` is a
 * count that can be read in it: the page then says what it was that day,
 * and what it is now. `glow` is the colour it lights the city in, taken from the
 * picture, where its average says little of that: a dark page with one
 * strong colour.
 */
export type Crop = [x: number, y: number, width: number, height: number];
export type Picture = {
  width: number;
  height: number;
  taken: string;
  crop?: Crop;
  tall?: Crop;
  gain?: number;
  dated?: string;
  glow?: string;
};

export type Project = {
  slug: string;
  name: string;
  /** For where there is little room, if the name is long. */
  short?: string;
  /** Two or three words for the index. */
  kind: string;
  /** One-line pitch under the name. */
  pitch: string;
  /** The same for the brief (app/brief), where the page's drawing is missing. */
  brief?: string;
  /** Live site; null for internal systems. */
  url: string | null;
  /** What its button says, instead of "Visit" and the address. */
  visit?: string;
  /** 2-3 headline metrics, value + short label. */
  metrics: ProjectMetric[];
  /** The one engineering story worth telling, for the details; `{key}` tokens fill in like the metrics'. */
  story: Array<{ label: string; text: string }>;
  /** What it is remembered for, in a line to be set large, and what is behind that. The whole story is with the details. */
  lead?: { says: string; then: string };
  /** What it runs on, by its repository's own dependencies. The wall of the stack section ranks by it. */
  stack: string[];
  /** The owner's own commits (default branch) and PRs opened: the snapshot lib/live refreshes. */
  contributions: { commits: number; prs: number };
  /** GitHub repo ("owner/name") for live commit and PR counts; unset keeps the snapshot. */
  repo?: string;
  /** Set for team projects, shown under the name; absent means solo. */
  role?: string;
  /** The month of its repository's first commit (GitHub, read 2026-12-23). */
  since?: string;
  /** The month it was built up again from nothing. */
  again?: string;
  /** Its site is for adults, which its button says before anyone opens it at work. */
  adults?: true;
  /** Absent for internal systems, which are drawn instead (`scale`). */
  picture?: Picture;
  /** Internal systems have no picture: their size, drawn to count (lib/dial.ts). */
  scale?: { pages: number; routes: number; crons: number };
  /** Gameplay video, played on click, on the product's screen too (components/trailer.tsx). */
  youtubeId?: string;
};

export function videoUrl(youtubeId: string): string {
  return `https://www.youtube.com/watch?v=${youtubeId}`;
}

/** Browsers keep a picture for a week, so its address says which day's it is: a new one is never taken for the old. */
export function projectImage({ slug, picture }: Pick<Project, "slug" | "picture">): string {
  return `/projects/${slug}.webp?v=${picture?.taken ?? 0}`;
}

/**
 * Facts verified against each project's repository (2026-11). Countable
 * metrics are `live`: lib/live reads them from each site's own public files
 * on every build and daily revalidation, falling back to
 * lib/live/snapshot.json. Static values that can grow use floors ("~800").
 *
 * `contributions` is a snapshot from GitHub search. For the six solo
 * projects with a `repo` (2026-11-08): whole-repo totals, every commit on
 * the default branch (AI agent commits included) and every PR, matching
 * each repo's own counters; with GITHUB_TOKEN set,
 * lib/live/contributions.ts refreshes them. For the AI Angels team repos
 * (2026-11-02, no `repo`): mlsmi's own commits and PRs only.
 */
export const PROJECTS: Project[] = [
  {
    slug: "marsrally",
    name: "Mars Rally Championship",
    short: "Mars Rally",
    kind: "3D game",
    pitch:
      "Browser rally racing on Mars: deterministic physics, online races for eight, rover upgrades and leaderboards the server checks.",
    url: "https://marsrallychampionship.com",
    visit: "Play the game",
    metrics: [
      { value: "60 Hz", label: "physics, the same in browser and server" },
      { value: "916", label: "runs driven again when a rule changed" },
      { value: "14 of 28", label: "ChatGPT answers on racing and Mars cite its pages" },
    ],
    story: [
      { label: "Problem", text: "The leaderboard trusted the browser. Anyone with devtools could have posted a one-second run." },
      { label: "Decision", text: "Send the driver’s inputs, not the result. The server drives them again and posts its own time." },
      { label: "Result", text: "One steering byte or one millisecond off, and the run is refused. The price: every old time was reset." },
    ],
    // The main menu, without the bar over it and the keys under it.
    picture: { width: 2160, height: 1440, taken: "2026-12-24", crop: [0, 0.095, 1, 0.825] },
    stack: [
      "Next.js",
      "React",
      "TypeScript",
      "Node.js",
      "Three.js",
      "Colyseus",
      "Supabase",
      "PostgreSQL",
      "WebCodecs",
      "Claude",
      "ElevenLabs",
      "Playwright",
      "GitHub Actions",
      "X API",
    ],
    contributions: { commits: 2860, prs: 477 },
    repo: "mlsmi/marsrally",
    since: "2026-04",
    youtubeId: "jPuZHK-mp8E",
  },
  {
    slug: "aiangels",
    name: "AI Angels",
    kind: "AI companions",
    pitch:
      "AI companions on the web and Telegram. I\u00a0lead the engineering: architecture, code reviews and a three-person team.",
    url: "https://www.aiangels.io",
    adults: true,
    role: "Engineering lead, 3-person team",
    metrics: [
      { live: "aiangels.companions", label: "companions with chat and voice" },
      { value: "132,000", label: "pages indexed by Google" },
      { value: "~4,000", label: "Google clicks a day" },
    ],
    story: [
      { label: "Problem", text: "Any AI provider can fail in the middle of a sentence, and every reply has to be a safe one." },
      { label: "Decision", text: "Models run as A/B arms with failover, while a safety classifier reads along in real time." },
      {
        label: "Result",
        text: "A provider can go down and the chat goes on, in 12 languages. Minors are locked out for good, and crisis lines cover 173 countries.",
      },
    ],
    lead: {
      says: "One model fails.\nAnother answers.",
      then: "Any AI provider can go down in the middle of a reply. The chat goes on, and a safety classifier reads along.",
    },
    // The chat alone: no side menu, scrollbar or call panel.
    picture: { width: 1600, height: 1122, taken: "2026-11-02", crop: [0.1631, 0.0535, 0.56, 0.314], tall: [0.1631, 0.0535, 0.303, 0.232] },
    stack: ["Next.js", "React", "Supabase", "PostgreSQL", "Prisma", "Vercel AI SDK", "xAI Grok", "Deepgram", "ElevenLabs", "Telegram bots"],
    contributions: { commits: 4862, prs: 932 },
  },
  {
    slug: "aiangels-admin",
    name: "AI Angels Admin",
    short: "Admin",
    kind: "Operations platform",
    pitch:
      "What runs AI Angels: an image and video studio, a companion generator, pricing tests, SEO audits and outreach. It is internal, so it is drawn here from its real numbers.",
    brief: "What runs AI Angels: an image and video studio, a companion generator, pricing tests, SEO audits and outreach.",
    url: null,
    scale: { pages: 89, routes: 477, crons: 16 },
    role: "Engineering lead, 3-person team",
    metrics: [
      { value: "18", label: "A/B tests, 13 of pricing layouts" },
      { value: "59,000", label: "keywords audited on Google data" },
      { value: "40,000+", label: "SEO videos, 11,700+ images" },
    ],
    story: [
      { label: "Problem", text: "A video takes far longer to make than a photo. In one queue, slow clips would hold up everything behind them." },
      { label: "Decision", text: "Two cron lanes: casting, reference images and photos on one, video on the other." },
      { label: "Result", text: "Companions are cast, photographed and filmed on schedule, and a slow render blocks nothing." },
    ],
    lead: {
      says: "Slow videos never hold up\nthe photos.",
      then: "A video takes far longer to make than a photo, so casting, reference images and photos have one cron lane and video has another.",
    },
    stack: ["Next.js", "React", "Supabase", "PostgreSQL", "Seedream", "Seedance", "Kling", "ffmpeg", "deck.gl", "Recharts", "Playwright"],
    contributions: { commits: 788, prs: 249 },
  },
  {
    slug: "aiwizard",
    name: "aiwizard",
    kind: "AI tools directory",
    pitch:
      "A directory of AI tools. An LLM pipeline researches, writes and checks every listing, and owners verify themselves with a badge.",
    url: "https://www.aiwizard.ai",
    metrics: [
      { live: "aiwizard.tools", label: "tools reviewed, in {aiwizard.categories} categories" },
      { live: "aiwizard.pages", label: "pages per build" },
      { value: "0.78 s", label: "slowest read in a build, was 2.97" },
    ],
    story: [
      { label: "Problem", text: "The model could not say no. A domain for sale and an outage page each got a review." },
      { label: "Decision", text: "Every home page is checked before a model may read it, and every review again before it goes live." },
      { label: "Result", text: "Of the 500 tools written in this run, 495 went live. Five shared ten words in a row with a source." },
    ],
    lead: {
      says: "Every home page is checked\nbefore a model reads it.",
      then: "A domain that was for sale once got a review: the model could not say no. Now the checks go first, and each review is checked again before it goes live.",
    },
    // The search and the hat, without the paid placements under them.
    picture: { width: 2160, height: 1440, taken: "2026-12-24", crop: [0.01, 0.105, 0.98, 0.755], glow: "#2f6df6", dated: "11,608 tools" },
    stack: [
      "Next.js",
      "React",
      "TypeScript",
      "Node.js",
      "Tailwind CSS",
      "Supabase",
      "PostgreSQL",
      "Claude",
      "DeepSeek",
      "Vercel AI SDK",
      "Firecrawl",
      "Puppeteer",
      "Recharts",
      "Radix UI",
      "Zod",
      "Vitest",
      "GitHub Actions",
    ],
    contributions: { commits: 1208, prs: 165 },
    repo: "mlsmi/aiwizard",
    since: "2026-01",
  },
  {
    slug: "agi",
    name: "Alien Goats Invasion",
    short: "Alien Goats",
    kind: "Multiplayer RPG",
    pitch:
      "A multiplayer RPG in a rebuilt Bay Area, from the Mission to a boss on Alcatraz. Your rarest NFT goat is your character.",
    url: "https://www.aliengoatsinvasion.com",
    visit: "Enter the game",
    metrics: [
      { value: "8", label: "skills to level, combat to cooking" },
      { value: "274", label: "checks on its map and rules" },
      { value: "64", label: "players fit in one shared world" },
    ],
    story: [
      { label: "Problem", text: "If the server crashed after a pickup was saved but before the drop was, one sword had two owners." },
      { label: "Decision", text: "A drop leaves its owner’s database record first, and only then appears on the ground." },
      { label: "Result", text: "A crash can lose loot, never copy it, and the write stays hidden inside a 600 ms tick." },
    ],
    lead: {
      says: "A crash can lose loot.\nIt can never copy it.",
      then: "Between two saves it could leave one sword with two owners. Now a drop leaves its owner’s record first.",
    },
    // The game world without the token strip and the side menu.
    picture: { width: 1600, height: 1000, taken: "2026-11-01", crop: [0.205, 0.06, 0.78, 0.78], tall: [0.25, 0.2, 0.68, 0.64], gain: 1.7 },
    stack: [
      "Next.js",
      "React",
      "TypeScript",
      "Node.js",
      "Tailwind CSS",
      "Three.js",
      "Colyseus",
      "Supabase",
      "PostgreSQL",
      "Drizzle",
      "Neon",
      "Redis",
      "Solana",
      "Metaplex",
      "Radix UI",
      "Recharts",
      "Remotion",
      "Zod",
      "GitHub Actions",
    ],
    contributions: { commits: 2501, prs: 392 },
    repo: "mlsmi/agi",
    since: "2025-11",
  },
  {
    slug: "buybitcoinsmart",
    name: "buybitcoinsmart",
    kind: "Programmatic SEO",
    pitch:
      "How to buy bitcoin in every country, in {bbs.languages} languages. A second model tries to refute each translation.",
    url: "https://www.buybitcoinsmart.com",
    metrics: [
      { value: "~140", label: "Google clicks a day after three months" },
      { value: "4.5 GB", label: "cut from a build, every page kept" },
    ],
    story: [
      {
        label: "No source, no guide",
        text: "A country gets a tax guide only where an official source can be quoted. Where there is none, its page says so.",
      },
      {
        label: "The hard part",
        text: "An empty list once dropped 4,112 of 5,217 pages from a build that reported success. A check that asks for real pages caught it.",
      },
    ],
    lead: {
      says: "4,112 of 5,217 pages vanished.\nThe build said success.",
      then: "One empty list had dropped them. A check that asks for real pages caught it.",
    },
    // The headline and its map.
    picture: { width: 2160, height: 1350, taken: "2026-12-24", crop: [0.005, 0.1, 0.985, 0.735], glow: "#f89318" },
    stack: [
      "Next.js",
      "React",
      "TypeScript",
      "Node.js",
      "Tailwind CSS",
      "Supabase",
      "PostgreSQL",
      "Claude",
      "Playwright",
      "Remotion",
      "ffmpeg",
      "D3",
      "Zod",
      "GitHub Actions",
    ],
    contributions: { commits: 3696, prs: 176 },
    repo: "mlsmi/buybtcsmart",
    since: "2026-08",
  },
  {
    slug: "airdropstop",
    name: "AirdropStop",
    kind: "Crypto directory",
    pitch:
      "A directory of crypto airdrops. Every fact in it is tied to a quote from the project’s own pages.",
    url: "https://www.airdropstop.com",
    metrics: [
      { live: "airdropstop.tracked", label: "airdrops tracked, {airdropstop.live} live now" },
      { value: "0.7 MB", label: "for the whole list, was 2.6" },
    ],
    story: [
      {
        label: "A reviewer told only to find faults",
        text: "It has read every AI draft here. What it blocks is fixed before it goes out, or held back.",
      },
      {
        label: "The hard part",
        text: "The first database was lost. Its pages came back word for word from a cache 615 days old, and every change is now a commit.",
      },
    ],
    lead: {
      says: "Brought back from a cache 615 days old.",
      then: "The first database was lost. Its pages were recovered word for word, and every change is a commit now.",
    },
    // The headline and its parachute, without the bar over them.
    picture: { width: 2160, height: 1440, taken: "2026-12-24", crop: [0.01, 0.1, 0.98, 0.85], tall: [0.01, 0.1, 0.98, 0.71], glow: "#25c461", dated: "496 airdrops" },
    stack: ["Next.js", "React", "TypeScript", "Node.js", "Tailwind CSS", "Firecrawl", "Claude", "Zod", "GitHub Actions"],
    contributions: { commits: 659, prs: 33 },
    repo: "mlsmi/airdropstop",
    since: "2024-07",
    again: "2026-10",
  },
  {
    slug: "ilusalong24",
    name: "Ilusalong24",
    kind: "Local directory",
    pitch: "Estonia’s beauty salons and clinics, each checked by an editor and prerendered in four languages.",
    url: "https://ilusalong24.ee",
    metrics: [
      { live: "ilusalong.salons", label: "salons in {ilusalong.towns} towns" },
      { value: "~440", label: "facts corrected, each with its source" },
    ],
    story: [
      {
        label: "Grammar is data",
        text: "Town names bend in Estonian, Russian and Finnish. Every form is written by hand, never guessed.",
      },
      {
        label: "The hard part",
        text: "An empty page must never go live. A data error stops the release, and the last good site stays up.",
      },
    ],
    lead: {
      says: "Every town name\ndeclined by hand.",
      then: "Estonian, Russian and Finnish change a town’s name inside a sentence, so no ending is left to a guess.",
    },
    // All but the bar over it.
    picture: { width: 2160, height: 1440, taken: "2026-12-24", crop: [0, 0.095, 1, 0.905], glow: "#c8102e", dated: "676 salons" },
    stack: [
      "Next.js",
      "React",
      "TypeScript",
      "Node.js",
      "Tailwind CSS",
      "Supabase",
      "PostgreSQL",
      "next-intl",
      "MapLibre",
      "Sentry",
      "Claude",
      "Vercel AI SDK",
      "Puppeteer",
      "Recharts",
      "Radix UI",
      "Zod",
      "Vitest",
      "GitHub Actions",
    ],
    contributions: { commits: 914, prs: 154 },
    repo: "mlsmi/ilukliinikud",
    since: "2026-04",
  },
];
