# meelismikiver.com portfolio

Personal portfolio of Meelis Mikiver ([@mlsmi](https://github.com/mlsmi)):
a single page that opens on a WebGL city built from the owner's GitHub
year. Next.js 16 (App Router), React 19, TypeScript and Tailwind CSS v4, no
animation or 3D library. Everything prerenders;
the GitHub activity section revalidates daily (ISR) and `/api/contact` is
the one dynamic route.

## Commands

```bash
npm run dev        # dev server
npm run build      # production build
npm start          # serve the production build
npm run lint       # eslint (flat config)
npm run typecheck  # tsc --noEmit
npm test           # unit tests: GitHub stats, calendar geometry, camera
npm run capture    # re-capture live-site screenshots into public/projects/
npm run smoke      # post-build smoke check: npx tsx scripts/smoke.ts [url]
```

## GitHub activity data

`lib/github/fetch.ts` never throws. The headline ("contributions in the
last year") is always the sum of the calendar's days, never a source's own
total: the public API's `total.lastYear` lagged the calendar by a week at
the Sunday rollover (14,943 against a day sum of 14,805, when the profile
said 14,808). Source order:

1. **Public contributions API** (`github-contributions-api.jogruber.de`),
   which mirrors the public profile. The profile includes private
   contributions, so no token is required for the full picture, and the
   site shows exactly the profile's number.
2. **GitHub GraphQL**, only if the public API fails and only with
   `GITHUB_CALENDAR_TOKEN` set (optional). GraphQL counts only what its
   token can see, so it must be a token that sees every repo you contribute
   to. It deliberately never uses `GITHUB_TOKEN`: that token is scoped to
   the project repos for commit counts and would undercount by thousands
   (it showed 9,587 instead of 14,769).
3. **`lib/github/fallback.json`**, a committed snapshot, so the page builds
   and revalidates even with every network path down. Refresh it with:
   `curl -s 'https://github-contributions-api.jogruber.de/v4/mlsmi?y=last' > lib/github/fallback.json`

## Live project numbers

The countable numbers on the project cards (tools, airdrops, pages,
salons, companions) are read from each project's own public files, so
they stay current without hand edits. `lib/live/` fetches them in the page
render: on every build, and again with the page's daily revalidation.
**No environment variables are needed for these.**

| Project | Numbers | Source |
| --- | --- | --- |
| AirdropStop | airdrops tracked, live now | `llms.txt` summary line |
| aiwizard | tools; categories and pages | `llms-full.txt`; `sitemap.xml` |
| buybitcoinsmart | pages, page types, languages, comparisons | the base-language sitemaps of its sitemap index (hreflang alternates count every language) |
| Ilusalong24 | salons, towns | the homepage stats strip |
| AI Angels | companions | `/chat/<slug>` pages in its sitemaps |

Fallbacks: every number starts as the committed `lib/live/snapshot.json`
and is replaced only by a plausible live value (near the snapshot), so a
site being down or changing its format never breaks the build or shows a
wrong number. `npm run live:refresh` re-reads every source and rewrites the
snapshot (`-- --check` only prints). Google figures (indexed pages, clicks a
day) have no public source and stay hand-edited in `lib/projects.ts`.

In `lib/projects.ts` a metric is either static (`value`) or live
(`live: "aiwizard.tools"`), and labels can carry tokens like
`{bbs.languages}`.

### Live commit and PR counts (needs a token)

The repos are private, so live commit and PR counts (whole-repo totals,
see "Content") need a read-only GitHub token; without one the snapshot in
`lib/projects.ts` stands.

1. github.com → Settings → Developer settings → Fine-grained tokens →
   Generate. Resource owner: `mlsmi`. Repository access: the project repos.
   Permissions (read-only): **Contents**, **Pull requests**, **Metadata**.
2. Vercel → portfolio → Settings → Environment Variables: add
   `GITHUB_TOKEN` (Production and Preview), then redeploy.
3. A fine-grained token covers one owner. For repos under an organisation
   add `GITHUB_TOKEN_<OWNER>` too (e.g. `GITHUB_TOKEN_ACME_LABS` for
   `acme-labs/...`).

Each project with a `repo` in `lib/projects.ts` is refreshed (mapped:
marsrally, agi, airdropstop, aiwizard, buybitcoinsmart →
`mlsmi/buybtcsmart`, ilusalong24 → `mlsmi/ilukliinikud`; the token needs
exactly these six repos). To cover AI Angels or its admin dashboard, add
`repo: "owner/name"` to that project (and a `GITHUB_TOKEN_<OWNER>` if
the repo lives under an organisation). This token is not used for the
contribution heatmap (see "GitHub activity data").

## Contact form

`/api/contact` sends through Resend when configured and **answers 503
honestly when it is not** (the form then points visitors at GitHub and
LinkedIn). To switch it on, set these in Vercel → Project → Settings →
Environment Variables (see `.env.example`):

- `RESEND_API_KEY` (resend.com → API Keys)
- `CONTACT_TO_EMAIL` (where messages are delivered)
- `RESEND_FROM_EMAIL` (optional; defaults to `onboarding@resend.dev`)

Spam handling: a honeypot field answered with a fake success, plus a
per-instance sliding-window rate limit (5 requests / 10 minutes per IP).

## Analytics

Vercel Web Analytics (`@vercel/analytics`, mounted in `app/layout.tsx`):
cookieless page-view counts, visitors, referrers, countries and devices.
In production the script and its beacons are same-origin
(`/_vercel/insights/*`). It records only once Web Analytics is enabled
for the project: Vercel dashboard → portfolio → Analytics → Enable. Views
appear there; local and preview builds don't count.

## Media

- `public/projects/*.webp` are real captures of the live sites, taken by
  `scripts/capture.ts` (1600x1000 at 2x, compressed to WebP). The AI Angels
  image is an app screenshot supplied by the owner, not captured; the admin
  dashboard has none, so `components/admin-schematic.tsx` draws its real
  size to count (`scale` in `lib/projects.ts`).
- `scripts/render-mocks.ts` renders `public/og.png` from the hero of a
  running build (so the social card is the real city), and the small
  image that lights the admin stage from `scripts/mock-admin-card.html`.
- The game cards (`marsrally`, `agi`) accept a `youtubeId` in
  `lib/projects.ts`: the screenshot gets a "Play demo" button and the
  YouTube iframe (privacy-enhanced youtube-nocookie.com) mounts only on
  click (`components/demo-video.tsx`), so nothing loads from YouTube
  until a visitor asks for it.

## The skyline

The hero is a city drawn from the contribution calendar: one tower per day,
its height that day's contributions, one window floor per four. Scrolling
flies the camera down among the towers, then up overhead while the city
flattens onto the real SVG calendar, cell on cell.

- `components/skyline/renderer.ts`, `shaders.ts`: plain WebGL2. Instanced
  boxes, a mirrored pass for the wet floor, falling commits that light the
  roof they land on, MSAA and bloom. The canvas is transparent, so the hero
  name (DOM text) stands behind the towers and the copy in front.
- `components/skyline/skyline.tsx`: scroll position to camera, hover
  tooltips, the name following the camera. It stops drawing off screen and
  once landed, and lowers its resolution when frames run slow.
- `lib/skyline/camera.ts`: the camera maths, unit tested. `calendarShot`
  is what makes the landing exact.
- `lib/github/calendar.ts`: the cell geometry the SVG and the city share.
  Change it there, never in one of the two.
- `app/globals.css` `.world`: the layers (name 0, view 2, copy 3). Nothing
  around the name may open a stacking context. `data-live` is `full` or
  `still` once WebGL runs, `data-landed` hands over to the SVG,
  `data-flat` means no WebGL.

Everything readable is server HTML, so all of this can be missing: with
reduced motion the city is one still frame, and without WebGL or JS an SVG
silhouette of the same year stands in (`components/year-silhouette.tsx`).
The scroll distance of the flight and the project stages is reserved in CSS
from the first paint, so links like `/#contact` land where they should.

## Effects

Interface effects are adapted from
[Aceternity UI](https://ui.aceternity.com/components) and
[Magic UI](https://magicui.design/docs/components) and ported without
their `motion` dependency, next to a few of the site's own: CSS in
`app/globals.css`, plus small client components that write CSS variables or
DOM attributes instead of re-rendering. All of them use the one cyan
accent, and all of them sit behind `prefers-reduced-motion`.

| Where | Source | Implementation |
| --- | --- | --- |
| Header | Resizable Navbar | `components/site-header.tsx`, `.site-bar`; the pill rests on the section in view (`aria-current`), and a hairline shows scroll progress |
| Hero name | own | `components/hero-name.tsx`: Archivo's width axis, letters widen near the pointer while the line keeps its width |
| Hero role, "agents" in the hero copy | Encrypted Text | `components/encrypted-text.tsx` (server HTML keeps the real text; "agents" decrypts after the pointer box lands and replays on hover) |
| Hero phrase | Pointer Highlight | `components/pointer-highlight.tsx`, `.ph-*` |
| GitHub stats | Text Flipping Board | `components/flap-value.tsx`, `.flap*` (server HTML keeps the real values) |
| Work header | Magic UI Terminal | `components/terminal-receipts.tsx` (numbers from `lib/projects.ts`), `components/arm-on-view.tsx`, `.term-*` |
| Lead projects | own | `components/project-stage.tsx`, `components/stage-deck.tsx`, `.stage*`: full-screen stages that stack, each lit by its own screenshot |
| Project cards, contact form | Glowing Effect, Card Spotlight | `components/glow-field.tsx` (one listener for every `[data-glow]`), `.glow-panel` |
| Between Work and AI | Magic UI Scroll Based Velocity | `components/velocity-marquee.tsx`, `RESULTS` in `lib/skills.ts`, `.vm-*` |
| AI section | own | `components/agent-pipeline.tsx`: work passing the four gates or sent back, on a canvas behind real lists |
| Stack | own | `components/stack-explorer.tsx`: pick a product, its technologies light up (`stack` in `lib/projects.ts`) |
| Contact | Hero Highlight dots, Stateful Button | `.dot-field` (lit by GlowField), `components/contact-form.tsx` |

Pointer effects only run with a mouse or pen. Scroll-driven ones fall
back to a static state in browsers without `animation-timeline`.

The display face is Archivo (OFL, `app/fonts/`), one weight, subset to a
20 KB file.

## Content

All copy and data live in `lib/site-config.ts`, `lib/projects.ts` and
`lib/skills.ts`. Countable project metrics are live (see "Live project
numbers"); static ones that can grow use floors ("~800").

Each card's commit and PR counts (`contributions` in `lib/projects.ts`)
are a snapshot, refreshed live when a token is set (see "Live project
numbers"). For the six solo projects they are whole-repo totals, matching
each repo page's counters: every commit on the default branch and every
PR. That deliberately includes commits made by AI agents (Claude Code,
Cursor Agent), which carry the agents' identities and are not credited to
mlsmi (`author:mlsmi` alone gave Mars Rally 1,850 of its 2,062). The AI
Angels team repos keep mlsmi's own share. The queries also work by hand:

```bash
gh api -X GET search/commits -f q='repo:mlsmi/marsrally author-date:>1970-01-01' --jq .total_count
gh api -X GET search/issues -f q='repo:mlsmi/marsrally is:pr' --jq .total_count
```
