export type SkillGroup = { name: string; items: string[] };

/**
 * Every item is backed by code in one of the eight project repos. Shown on
 * the stack section's sheet and in the brief (app/brief).
 */
export const SKILL_GROUPS: SkillGroup[] = [
  {
    name: "AI Engineering",
    items: [
      "Agentic coding with Claude Code, Cursor, Codex and Grok",
      "LLM content pipelines with judge, writer and refuter passes",
      "Claude, DeepSeek, xAI Grok and Mistral via Vercel AI SDK",
      "Streaming chat with model A/B arms and provider failover",
      "AI image and video generation: Seedream, Seedance, Kling, Grok Imagine",
      "Voice AI: Deepgram, ElevenLabs, realtime calls",
      "Agent APIs and MCP servers for AI-written content",
    ],
  },
  {
    name: "SEO & Growth",
    items: [
      "Programmatic SEO at 130k+ indexed pages",
      "International SEO: 96 locales, reciprocal hreflang",
      "Sharded sitemap indexes, video and image sitemaps",
      "JSON-LD structured data across 15+ schema types",
      "IndexNow, llms.txt and answer-engine optimization",
      "Search Console and Semrush keyword pipelines",
      "Internal-linking engines and thin-content gates",
    ],
  },
  {
    name: "Frontend",
    items: ["TypeScript", "React 19", "Next.js 15/16 App Router", "Tailwind CSS", "next-intl", "Radix and shadcn/ui", "Recharts and deck.gl"],
  },
  {
    name: "Backend & Data",
    items: [
      "PostgreSQL",
      "Supabase (Auth, RLS, RPCs)",
      "Prisma",
      "Drizzle and Neon",
      "Upstash Redis",
      "Vercel crons and background drains",
    ],
  },
  {
    name: "Payments, Auth & Email",
    items: [
      "Multi-gateway card payments, routed per plan",
      "Crypto payments with reconciliation crons",
      "Telegram Stars and TON",
      "Auth: email codes, Google and Discord OAuth, guest-to-account merge",
      "Email: Mailgun, SendGrid and SMTP failover, drip sequences",
      "PostHog analytics and OneSignal push",
      "Firecrawl data harvesting",
    ],
  },
  {
    name: "Realtime, 3D & Media",
    items: [
      "Three.js",
      "Colyseus authoritative servers",
      "Deterministic physics with server re-simulation",
      "WebCodecs video rendering",
      "ffmpeg video pipelines",
    ],
  },
  {
    name: "Web3 & Telegram",
    items: [
      "Telegram Mini Apps",
      "Telegram bots (Bot API)",
      "Solana and Sign-In With Solana",
      "Metaplex NFTs",
      "On-chain event automation",
    ],
  },
  {
    name: "Platform & Ops",
    items: [
      "Vercel at scale (ISR and build economics)",
      "GitHub Actions incl. a self-hosted GPU runner",
      "Playwright and Vitest",
      "Railway WebSocket relays",
      "Admin dashboards and internal tools",
    ],
  },
];

/** The coding agents and models driven daily; the method section names the first four. */
export const AI_TOOLS = ["Claude Code", "Cursor", "Codex", "Grok", "DeepSeek", "Vercel AI SDK"];
