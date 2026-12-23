/**
 * What a product's sheet says beyond its stop (components/project-parts.tsx):
 * decisions worth telling, and what else it does, by field. Decisions were
 * read in the products' own repositories (2026-12); the rest is verified
 * like lib/projects.ts.
 */
export type Notes = {
  decisions?: Array<{ title: string; text: string }>;
  /** Lists of "Label: detail". */
  does?: Array<{ name: string; items: string[] }>;
};

export const NOTES: Record<string, Notes> = {
  marsrally: {
    decisions: [
      {
        title: "Five upgrades measured, four shipped",
        text: "An upgrade has to help without becoming the one thing to buy. Two scripted drivers measured each on the real physics. The fifth moved a hairpin by 0.03 seconds, so it was cut.",
      },
      {
        title: "A new rule without wiping the boards",
        text: "Pilots used the free return to the last gate as a shortcut. It now costs five seconds, stored in each recording. 916 older runs were charged by driving them again, and each still replays to its new time.",
      },
      {
        title: "Deleting the automatic graphics setting",
        text: "It measured once, during the loading countdown, and locked ordinary machines to the lowest quality for good. Its replacement reads only driven frames, and takes back any step that does not help.",
      },
    ],
    does: [
      {
        name: "The game",
        items: [
          "Rover upgrades: motors, tyres, brakes and suspension, bought with bolts the server pays only for runs it re-simulated; the levels ride in the run’s input tape, so upgraded runs verify too, and each level adds less, capped a few per cent over stock",
          "Onboarding: a rally school for the handbrake turn whose corners were tuned by driving them in the sim, and stages that unlock one after another",
          "Damage: dents, roof crushes and paint scrapes from sim events, replayed exactly from seeded records",
          "Sound: a five-track soundtrack at 128 BPM mixed live by the game (opened by speed, ducked under every pace note), the co-driver over a radio chain, and sampled menu sounds on the site and in the game",
          "Title-screen menu: the site’s home page is the game’s main menu, five tiles driven by mouse, keyboard or gamepad, and every screen it opens (garage, boards, pilot, stages) sits under one title bar with tabs",
        ],
      },
      {
        name: "Boards and replays",
        items: [
          "Daily boards: every board keeps a TODAY list beside the all-time one, with a daily challenge and day prizes paid in bolts when the UTC day closes",
          "Storm boards: deterministic wind and gusts as a pure function of seed and tick, so calm runs stay bit-identical",
          "Replays: any board run rebuilt from its input tape and rendered to 1080p video in the browser",
          "Record broadcasts: a new all-time record starts a GitHub Actions job that renders the run’s replay from its tape and posts the video to X",
        ],
      },
      {
        name: "Reach",
        items: [
          "Answer engines: on 2 December 2026, 28 questions about racing games and Mars were put to ChatGPT with web search on, in English from the US; 14 answers cited the site’s pages",
          "Game portals: a full CrazyGames SDK build (cloud save, verified accounts, rooms, ads), Kongregate and Y8 builds and a no-tracking build, each with its own menus inside the frame",
          "Pilots: sign in with X, a cloud save with a three-way merge, and a call sign and flag shown on the boards and on the rover’s door plates",
        ],
      },
    ],
  },
  aiangels: {
    does: [
      {
        name: "Chat and voice",
        items: [
          "Chat and voice: streaming LLM chat with model A/B arms and provider failover; voice via Deepgram, ElevenLabs and realtime calls",
          "Memory and realism: facts extracted every turn, session summaries and a nightly profile, proactive messages, multi-bubble replies with reactions",
          "Group chats: an LLM director picks which of two companions speaks, with a scoring fallback and an energy budget for companion-to-companion banter",
          "Languages: the app runs in 12 languages with right-to-left layout, and companions reply in each user’s own language",
          "Safety: a real-time classifier, hard blocks, a permanent minor lock, crisis lines for 173 countries and an 18+ gate",
        ],
      },
      {
        name: "Accounts and money",
        items: [
          "Auth orchestration: email codes, Google and Discord OAuth, guest sessions that merge into the account on signup, Telegram account linking",
          "Payments: 4 gateway integrations for cards and crypto, routed per plan, with signed webhooks and reconciliation crons",
          "Credit economy: per-action pricing, daily streaks and mystery gifts, server-side locked media, and a no-account Day Pass with claim codes",
          "Free and premium experiences: guests, free users and subscribers get different message caps, media access, content ratings and voice limits, all resolved server-side from one entitlement check, with separate trial limits",
          "Upgrade journey: in-character premium pitches at code-chosen moments with a guard against false claims, refusal cards that route to premium or credits, A/B-tested pricing layouts, promo codes, trials and a cancellation flow",
        ],
      },
      {
        name: "Creators and growth",
        items: [
          "Creator platform: users build and publish companions, set credit prices, and earn 70% of fan subscriptions plus tips, paid out in stablecoins",
          "Create wizard: seven steps from AI image and video generation to personality, names and version history",
          "Email automation: Mailgun, SendGrid and SMTP failover with health checks, localized code emails, drip and capture sequences",
          "Growth: database-driven A/B tests, referral rewards and a 50% affiliate program, push notifications and an installable PWA",
        ],
      },
    ],
  },
  "aiangels-admin": {
    does: [
      {
        name: "Making media",
        items: [
          "Companion generator: casting, reference images, photos and video, on two cron lanes so slow video renders never block the quick steps",
          "AI studio: image and video across Seedream, Grok, Seedance and Kling, shared character reference sets, a safety interlock on explicit references, and a pre-generated media library for in-chat requests",
        ],
      },
      {
        name: "Pricing and tests",
        items: [
          "A/B experiments shared with the live site: hashed bucketing for guests and accounts, traffic splits, 18 tests including 13 pricing-page layout variants, significance testing on the create flow",
          "Pricing and credits: plan editing with per-plan payment routing, pricing-page layouts measured against real payments, credit packs, promo codes and a credit-economy P&L",
          "Conversion: upsell notifications with view and click tracking, targeted popup flows, in-site partner ads with AI-generated creatives, and testimonials",
        ],
      },
      {
        name: "Search and outreach",
        items: [
          "SEO audit: 59,000 Semrush keywords against weekly Search Console data, with AI page-fit and index checks",
          "Content: landing pages over 5 templates with an AI-agent API (drafts until approved), an on-page chat widget, and a competitor review guide",
          "Outreach: AI agents research and score partner sites and draft emails, an investor-finding agent with an MCP API, affiliate recruiting and application review",
        ],
      },
      {
        name: "Running it",
        items: [
          "Engagement: segmented in-app notifications and drips, capped web push with quiet hours, and Telegram bot management with broadcasts",
          "Analytics: acquisition, a chat-health funnel, call and conversation analysis, LLM cost per model, a live user map, a chat moderation queue and payment drift detection",
        ],
      },
    ],
  },
  aiwizard: {
    decisions: [
      {
        title: "The fix was more queries, not fewer",
        text: "Builds read whole categories, 1,000 rows at a time, and 5 of 33 production builds in a week hit the 3 second limit. Now they read 100 rows and go on from the last one seen, in 0.23 to 0.78 seconds each.",
      },
      {
        title: "A failed build beats an empty page",
        text: "Any data error now fails the build, and the last good deployment stays up. The price: content waits for a deploy, and one bad read can hold it.",
      },
      {
        title: "A lost catalog, rebuilt from its own pages",
        text: "The old database was gone, but its static pages were still online. The response embedded in each became the source, and 910 tools in 123 categories came back.",
      },
    ],
    does: [
      {
        name: "The pipeline",
        items: [
          "Catalog pipeline: scrape, DeepSeek enrichment with Claude fallback, and import, with an originality gate that rejects any copied 10-word span",
          "Submit-a-tool pipeline: a submission waits for its badge, then an AI review job writes the listing and screenshots the site and its tutorial steps for admin review",
          "Semrush-driven category expansion: LLM assignment and fill passes grow a two-level tree of 1,000+ categories",
        ],
      },
      {
        name: "Trust and security",
        items: [
          "Badge verification: owners embed a badge, an automatic check confirms it (rendering JavaScript-built sites when needed), and a daily cron re-checks every verified tool; two misses unverify",
          "Verified tools earn a followed link, a blue check and verified-first placement on every listing; owners claim listings with a personal code carried on the badge",
          "Supabase security: RLS policies, column grants, SECURITY DEFINER RPCs and a moderation trigger guarding curation fields",
        ],
      },
    ],
  },
  agi: {
    decisions: [
      {
        title: "One map, compiled into both sides",
        text: "If browser and server disagree about the map, players run into walls they cannot see. Both are built from one file now, and a tab with an older world is refused and asked to refresh.",
      },
      {
        title: "The fallback that would not let go",
        text: "The browsers inside wallet apps drop WebGL often, and every automatic switch to the 2D view was saved. Now only an explicit choice is, and the phones that were stuck went back to 3D.",
      },
      {
        title: "The connect button that failed in silence",
        text: "It could stay broken for good, with nothing in any log. Each attempt now gets 30 seconds, and ends in a connection, the wallet picker or an error the player can read.",
      },
    ],
  },
  buybitcoinsmart: {
    decisions: [
      {
        title: "The empty list that deleted 4,112 routes",
        text: "Told that some sections have no Spanish version, the framework dropped 4,112 of 5,217 routes from one build, English included, and still reported them as built. Only the check that requests real addresses noticed.",
      },
      {
        title: "When the build machine ran out of disk",
        text: "54,500 pages took 26 GB. Every page stayed, and the waste went: repeated styles and a not-found page stored inside every page were 4.5 GB, gone in a day. 64,979 pages now take 22 GB.",
      },
      {
        title: "The guard that kept stale numbers",
        text: "A feed may not overwrite a figure taken from a company’s own disclosure. That guard then let six of them go stale, so any older than 60 days is now flagged for a person.",
      },
    ],
  },
  airdropstop: {
    decisions: [
      {
        title: "Lost database, so the repository became the CMS",
        text: "The one copy left of the 2024 site was a page cache about 615 days old. Its pages were recovered word for word into versioned files. Every change is now a commit and a build.",
      },
      {
        title: "What a status stands on",
        text: "Uniswap is listed as ended because its own support page says so: “The UNI token airdrop was held on September 1, 2020, at 12:00 am UTC.” A script looks for each quote, word for word, on the saved page.",
      },
      {
        title: "A silent page is not a fact",
        text: "No listing may say that a project has no token only because no page mentions one. Checking 77 listings again changed the token facts on 28.",
      },
      {
        title: "Every row kept, the page a quarter of the weight",
        text: "The main list was sent twice, as HTML and as data. It went from 2.6 MB to 0.7 MB, with all of its rows still in the HTML.",
      },
    ],
  },
  ilusalong24: {
    decisions: [
      {
        title: "A static site that refuses to publish empty",
        text: "A lasting database error stops the release, and the last good site stays up. Passing errors are tried again. The price: an edit waits for the next build.",
      },
      {
        title: "Copy that reads the live count",
        text: "The home page claimed 130 salons under a header that counted 409, in four languages. Numbers in the copy are tokens now, and the noun bends with them.",
      },
      {
        title: "A clinic list backed by licences",
        text: "A flag meant for licensed businesses sat on 259 of 365 listings, barbershops among them. It now follows the licence number on record.",
      },
    ],
  },
};
