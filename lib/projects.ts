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
 * picture: x, y, width, height. A 16:10 part fills the screen exactly.
 * `dated` prints the day under it, for a picture with counts in it that
 * the live numbers have since passed.
 */
export type Picture = { width: number; height: number; taken: string; dated?: true; crop?: [number, number, number, number] };

export type Project = {
  slug: string;
  name: string;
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
  /** The one engineering story worth telling; `{key}` tokens fill in like the metrics'. */
  story: Array<{ label: string; text: string }>;
  stack: string[];
  /** The owner's own commits (default branch) and PRs opened: the snapshot lib/live refreshes. */
  contributions: { commits: number; prs: number };
  /** GitHub repo ("owner/name") for live commit and PR counts; unset keeps the snapshot. */
  repo?: string;
  /** Set for team projects, shown under the name; absent means solo. */
  role?: string;
  /** Absent for internal systems, which are drawn instead (`scale`). */
  picture?: Picture;
  /** Optional capability list under the metrics, for integration depth. */
  highlights?: string[];
  /** Lead projects get a stop of their own (components/stop.tsx), the rest share one (components/trio.tsx). */
  lead?: boolean;
  /** Internal systems have no picture: their size, drawn to count (lib/dial.ts). */
  scale?: { pages: number; routes: number; crons: number };
  /** Gameplay video, played on click (components/trailer.tsx). */
  youtubeId?: string;
};

export function projectImage(slug: string): string {
  return `/projects/${slug}.webp`;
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
    kind: "3D game",
    pitch:
      "Browser rally racing on Mars: deterministic physics, online multiplayer, server-verified leaderboards and rover upgrades.",
    url: "https://marsrallychampionship.com",
    visit: "Play it in your browser",
    metrics: [
      { value: "60 Hz", label: "physics, driven again on the server" },
      { value: "24", label: "leaderboards over six stages" },
      { value: "8", label: "players in an online race" },
    ],
    story: [
      { label: "Problem", text: "The leaderboard trusted the browser. Anyone with devtools could have posted a one-second run." },
      { label: "Decision", text: "Send the driver's inputs, not the result. The server drives them again and posts its own time." },
      { label: "Result", text: "One steering byte or one millisecond off, and the run is refused. The price: every old time was reset." },
    ],
    picture: { width: 1600, height: 1000, taken: "2026-12-21" },
    highlights: [
      "Rover upgrades: motors, tyres, brakes and suspension, bought with bolts the server pays only for runs it re-simulated; the levels ride in the run's input tape, so upgraded runs verify too, and each level adds less, capped a few per cent over stock",
      "Title-screen menu: the site's home page is the game's main menu, five tiles driven by mouse, keyboard or gamepad, and every screen it opens (garage, boards, pilot, stages) sits under one title bar with tabs",
      "Sound: a five-track soundtrack at 128 BPM mixed live by the game (opened by speed, ducked under every pace note), the co-driver over a radio chain, and sampled menu sounds on the site and in the game",
      "Record broadcasts: a new all-time record starts a GitHub Actions job that renders the run's replay from its tape and posts the video to X",
      "Daily boards: every board keeps a TODAY list beside the all-time one, with a daily challenge and day prizes paid in bolts when the UTC day closes",
      "Storm boards: deterministic wind and gusts as a pure function of seed and tick, so calm runs stay bit-identical",
      "Game portals: a full CrazyGames SDK build (cloud save, verified accounts, rooms, ads), Kongregate and Y8 builds and a no-tracking build, each with its own menus inside the frame",
      "Damage: dents, roof crushes and paint scrapes from sim events, replayed exactly from seeded records",
      "Onboarding: a rally school for the handbrake turn whose corners were tuned by driving them in the sim, and stages that unlock one after another",
      "Pilots: sign in with X, a cloud save with a three-way merge, and a call sign and flag shown on the boards and on the rover's door plates",
      "Replays: any board run rebuilt from its input tape and rendered to 1080p video in the browser",
    ],
    stack: ["Next.js", "Three.js", "Colyseus", "WebCodecs", "Supabase", "ElevenLabs", "X API"],
    contributions: { commits: 2607, prs: 471 },
    repo: "mlsmi/marsrally",
    lead: true,
    youtubeId: "jPuZHK-mp8E",
  },
  {
    slug: "aiangels",
    name: "AI Angels",
    kind: "AI companions",
    pitch:
      "AI companions on the web and Telegram. I lead the engineering: architecture, code reviews and a three-person team.",
    url: "https://www.aiangels.io",
    role: "Engineering lead, 3-person team",
    metrics: [
      { live: "aiangels.companions", label: "companions with chat and voice" },
      { value: "132,000", label: "pages indexed by Google" },
      { value: "~4,000", label: "Google clicks a day" },
    ],
    story: [
      { label: "Problem", text: "Any AI provider can fail in the middle of a sentence, and every reply has to be a safe one." },
      { label: "Decision", text: "Models run as A/B arms with failover, while a safety classifier reads along in real time." },
      { label: "Result", text: "12 languages, an 18+ gate, a permanent lock for minors, and crisis lines for 173 countries." },
    ],
    // The chat alone: no side menu, scrollbar or call panel.
    picture: { width: 1600, height: 1122, taken: "2026-11-02", crop: [0.1631, 0.041, 0.5606, 0.4997] },
    highlights: [
      "Payments: 4 gateway integrations for cards and crypto, routed per plan, with signed webhooks and reconciliation crons",
      "Auth orchestration: email codes, Google and Discord OAuth, guest sessions that merge into the account on signup, Telegram account linking",
      "Email automation: Mailgun, SendGrid and SMTP failover with health checks, localized code emails, drip and capture sequences",
      "Chat and voice: streaming LLM chat with model A/B arms and provider failover; voice via Deepgram, ElevenLabs and realtime calls",
      "Group chats: an LLM director picks which of two companions speaks, with a scoring fallback and an energy budget for companion-to-companion banter",
      "Creator platform: users build and publish companions, set credit prices, and earn 70% of fan subscriptions plus tips, paid out in stablecoins",
      "Create wizard: seven steps from AI image and video generation to personality, names and version history",
      "Credit economy: per-action pricing, daily streaks and mystery gifts, server-side locked media, and a no-account Day Pass with claim codes",
      "Memory and realism: facts extracted every turn, session summaries and a nightly profile, proactive messages, multi-bubble replies with reactions",
      "Safety: a real-time classifier, hard blocks, a permanent minor lock, crisis lines for 173 countries and an 18+ gate",
      "Languages: the app runs in 12 languages with right-to-left layout, and companions reply in each user's own language",
      "Growth: database-driven A/B tests, referral rewards and a 50% affiliate program, push notifications and an installable PWA",
      "Free and premium experiences: guests, free users and subscribers get different message caps, media access, content ratings and voice limits, all resolved server-side from one entitlement check, with separate trial limits",
      "Upgrade journey: in-character premium pitches at code-chosen moments with a guard against false claims, refusal cards that route to premium or credits, A/B-tested pricing layouts, promo codes, trials and a cancellation flow",
    ],
    stack: ["Next.js", "Supabase", "Prisma", "Vercel AI SDK", "xAI Grok", "Deepgram", "Telegram bots"],
    lead: true,
    contributions: { commits: 4862, prs: 932 },
  },
  {
    slug: "aiangels-admin",
    name: "AI Angels Admin",
    kind: "Operations platform",
    pitch:
      "What runs AI Angels: an image and video studio, a companion generator, pricing tests, SEO audits and outreach. It is internal, so it is drawn here from its real numbers.",
    brief: "What runs AI Angels: an image and video studio, a companion generator, pricing tests, SEO audits and outreach.",
    url: null,
    scale: { pages: 89, routes: 477, crons: 16 },
    role: "Engineering lead, 3-person team",
    metrics: [
      { value: "18", label: "A/B tests, 13 of pricing layouts" },
      { value: "59,000", label: "keywords audited on weekly Google data" },
      { value: "40,000+", label: "SEO videos, 11,700+ images" },
    ],
    story: [
      { label: "Problem", text: "A video takes far longer to make than a photo. In one queue, slow clips would hold up everything behind them." },
      { label: "Decision", text: "Two cron lanes: casting, reference images and photos on one, video on the other." },
      { label: "Result", text: "Companions are cast, photographed and filmed on schedule, and a slow render blocks nothing." },
    ],
    highlights: [
      "Companion generator: casting, reference images, photos and video, on two cron lanes so slow video renders never block the quick steps",
      "AI studio: image and video across Seedream, Grok, Seedance and Kling, shared character reference sets, a safety interlock on explicit references, and a pre-generated media library for in-chat requests",
      "A/B experiments shared with the live site: hashed bucketing for guests and accounts, traffic splits, 18 tests including 13 pricing-page layout variants, significance testing on the create flow",
      "Pricing and credits: plan editing with per-plan payment routing, pricing-page layouts measured against real payments, credit packs, promo codes and a credit-economy P&L",
      "Conversion: upsell notifications with view and click tracking, targeted popup flows, in-site partner ads with AI-generated creatives, and testimonials",
      "Content: landing pages over 5 templates with an AI-agent API (drafts until approved), an on-page chat widget, and a competitor review guide",
      "Outreach: AI agents research and score partner sites and draft emails, an investor-finding agent with an MCP API, affiliate recruiting and application review",
      "Engagement: segmented in-app notifications and drips, capped web push with quiet hours, and Telegram bot management with broadcasts",
      "SEO audit: 59,000 Semrush keywords against weekly Search Console data, with AI page-fit and index checks",
      "Analytics: acquisition, a chat-health funnel, call and conversation analysis, LLM cost per model, a live user map, a chat moderation queue and payment drift detection",
    ],
    stack: ["Next.js", "Supabase", "Seedream", "Seedance", "Kling", "ffmpeg", "deck.gl", "Recharts", "Playwright"],
    lead: true,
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
      { live: "aiwizard.tools", label: "tools, reviewed and sorted" },
      { live: "aiwizard.categories", label: "categories on two levels" },
      { live: "aiwizard.pages", label: "pages prerendered per build" },
    ],
    story: [
      { label: "Problem", text: "The model could not say no. A domain for sale and an outage page each got a review." },
      { label: "Decision", text: "Every home page is checked before a model may read it, and every review again before it goes live." },
      { label: "Result", text: "Of the 500 tools written in this run, 495 went live. Five shared ten words in a row with a source." },
    ],
    // The front page without the sponsored tools under it.
    picture: { width: 1600, height: 1000, taken: "2026-11-01", dated: true, crop: [0.282, 0.06, 0.47, 0.47] },
    highlights: [
      "Badge verification: owners embed a badge, an automatic check confirms it (rendering JavaScript-built sites when needed), and a daily cron re-checks every verified tool; two misses unverify",
      "Verified tools earn a followed link, a blue check and verified-first placement on every listing; owners claim listings with a personal code carried on the badge",
      "Submit-a-tool pipeline: a submission waits for its badge, then an AI review job writes the listing and screenshots the site and its tutorial steps for admin review",
      "Catalog pipeline: scrape, DeepSeek enrichment with Claude fallback, and import, with an originality gate that rejects any copied 10-word span",
      "Semrush-driven category expansion: LLM assignment and fill passes grow a two-level tree of 1,000+ categories",
      "Supabase security: RLS policies, column grants, SECURITY DEFINER RPCs and a moderation trigger guarding curation fields",
    ],
    stack: ["Next.js", "Tailwind", "Supabase", "DeepSeek", "Claude", "Firecrawl", "Vercel crons"],
    lead: true,
    contributions: { commits: 591, prs: 113 },
    repo: "mlsmi/aiwizard",
  },
  {
    slug: "agi",
    name: "Alien Goats Invasion",
    kind: "Multiplayer RPG",
    pitch:
      "A multiplayer RPG in a rebuilt Bay Area, from the Mission to a boss on Alcatraz. Your rarest NFT goat is your character.",
    url: "https://www.aliengoatsinvasion.com",
    visit: "Enter the game",
    metrics: [
      { value: "8", label: "skills to level, combat to cooking" },
      { value: "14", label: "enemies, intern to board member" },
      { value: "64", label: "players fit in one shared world" },
    ],
    story: [
      { label: "Problem", text: "If the server crashed after a pickup was saved but before the drop was, one sword had two owners." },
      { label: "Decision", text: "A drop leaves its owner's database record first, and only then appears on the ground." },
      { label: "Result", text: "A crash can lose loot, never copy it, and the write stays hidden inside a 600 ms tick." },
    ],
    // The game world without the token strip and the side menu.
    picture: { width: 1600, height: 1000, taken: "2026-11-01", crop: [0.205, 0.06, 0.78, 0.78] },
    lead: true,
    stack: ["Next.js", "Three.js", "Colyseus", "Solana", "Metaplex", "Drizzle", "Neon", "Redis"],
    contributions: { commits: 2501, prs: 392 },
    repo: "mlsmi/agi",
  },
  {
    slug: "buybitcoinsmart",
    name: "buybitcoinsmart",
    kind: "Programmatic SEO",
    pitch:
      "How to buy bitcoin in every country, in {bbs.languages} languages. A second model tries to refute each translation.",
    url: "https://www.buybitcoinsmart.com",
    metrics: [
      { live: "bbs.pages", label: "pages, of {bbs.types} types" },
      { value: "~140", label: "Google clicks a day after three months" },
    ],
    story: [
      {
        label: "No source, no page",
        text: "83 of 232 countries have a tax guide, each quoting an official source. The rest say that none was found.",
      },
    ],
    picture: { width: 1600, height: 1000, taken: "2026-11-01", crop: [0.14, 0.1, 0.72, 0.72] },
    stack: ["Next.js", "Tailwind", "Supabase", "Claude", "i18n"],
    contributions: { commits: 2702, prs: 150 },
    repo: "mlsmi/buybtcsmart",
  },
  {
    slug: "airdropstop",
    name: "AirdropStop",
    kind: "Crypto directory",
    pitch:
      "Crypto airdrops, rebuilt from a lost database. Every fact is tied to a quote from the project's own pages.",
    url: "https://www.airdropstop.com",
    metrics: [
      { live: "airdropstop.tracked", label: "airdrops tracked, {airdropstop.live} live now" },
      { value: "0", label: "databases: the repository is the CMS" },
    ],
    story: [
      {
        label: "A reviewer told only to find faults",
        text: "Of 483 AI drafts that passed, 370 had a blocking fault fixed first. Another 76 were held back.",
      },
    ],
    picture: { width: 1600, height: 1000, taken: "2026-11-01", crop: [0.12, 0.1, 0.76, 0.76] },
    stack: ["Next.js", "Tailwind", "Firecrawl", "Claude"],
    contributions: { commits: 329, prs: 22 },
    repo: "mlsmi/airdropstop",
  },
  {
    slug: "ilusalong24",
    name: "Ilusalong24",
    kind: "Local directory",
    pitch: "Estonia's beauty salons and clinics, each checked by an editor and prerendered in four languages.",
    url: "https://ilusalong24.ee",
    metrics: [
      { live: "ilusalong.salons", label: "salons in {ilusalong.towns} towns" },
      { value: "9,600", label: "routes prerendered per build" },
    ],
    story: [
      {
        label: "Grammar is data",
        text: "Town names bend in Estonian, Russian and Finnish. Every form is written by hand, never guessed.",
      },
    ],
    picture: { width: 1600, height: 1000, taken: "2026-11-02", crop: [0.08, 0.1, 0.6, 0.6] },
    stack: ["Next.js", "Supabase", "next-intl", "Vercel"],
    contributions: { commits: 630, prs: 141 },
    repo: "mlsmi/ilukliinikud",
  },
];
