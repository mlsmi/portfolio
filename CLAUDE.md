# CLAUDE.md

Pointers for Claude Code sessions working on the portfolio site
(Meelis Mikiver, meelismikiver / mlsmi). Read `README.md` for
architecture, commands and the GitHub-data and contact-form designs.

## Git identity (required)

Before committing, always set (cloud/remote sessions don't inherit it):

```bash
git config user.name "mlsmi"
git config user.email "11808906+mlsmi@users.noreply.github.com"
```

Commits must be authored as **mlsmi**, never as a generic agent identity.

## Workflow: never push to main (owner rule, 2026-11-01)

`main` is production: the Vercel project **portfolio** (team "meelism's
projects") builds and deploys every commit that lands on it. Changes go:

1. Commit on a feature branch and push it.
2. Open a pull request against `main`, with the gate below green.
3. **Stop there. The owner merges PRs himself** (owner rule, 2026-11-01).
   Never merge a PR, and never `git push origin main`, not even a
   fast-forward.

## The gate (run before every PR)

The same runs on every pull request (`.github/workflows/gate.yml`). Run it
here first:

```bash
npm test            # stats, live numbers, calendar, camera, route, set pieces, contact form (node:test)
npm run lint
npm run typecheck
npm run build       # route table must show: /, /brief and /drawings/city.svg with 1d revalidate, only /api/contact dynamic
npm start           # then, in another step:
npm run smoke       # 26 checks against http://localhost:3000
npm run behave      # the same build in a real browser: keyboard, dialogs, links, slow displays, no scroll animations/motion/WebGL/JS, print
```

## Where things live

- All copy and data: `lib/site-config.ts`, `lib/facts.ts`,
  `lib/projects.ts` (8 projects), `lib/notes.ts` (their "All details"),
  `lib/cases/` (the data behind the drawings and set pieces, dated, read by
  hand from the products' repos), `lib/stack.ts` (the tools on the wall and
  what each does), `lib/skills.ts`.
  `/brief` reads the same files and must keep printing on one A4 page.
  Countable project metrics are `live` (README "Live project numbers"):
  `lib/live/` reads them from each site's public files per build and daily,
  never throws, and falls back to `lib/live/snapshot.json`
  (`npm run live:refresh` rewrites it). Commit/PR counts go live only with
  `GITHUB_TOKEN` (and a `repo` on the project); they are whole-repo totals
  matching each repo page (AI agent commits included), via
  `commitQuery`/`prQuery` in `lib/live/contributions.ts`.
- GitHub activity: `lib/github/` (public profile API → GraphQL only with
  `GITHUB_CALENDAR_TOKEN` → committed `fallback.json`; never throws). Never
  feed the calendar `GITHUB_TOKEN`: it is repo-scoped and undercounts.
  Refresh the snapshot with the curl in README.
- Design: dark single theme locked in `app/globals.css` (one accent,
  `--heat-*` scale for the heatmap, sharp corners; other colour comes only
  from the project screenshots). `display` is the Archivo utility for names,
  headings and figures. No em or en dashes in any user-visible text. No new
  dependencies without need.
- The page is one flight through a 3D city (README "The city"):
  `app/world.css` and `app/styles/` (one file per section) compose it,
  `components/skyline/scenes.ts` measures the result and points the camera
  to match, `lib/skyline/` is the tested maths. The set pieces
  (`lib/skyline/pieces.ts`) are built from the products' own data.
  One tower per calendar day, always the real counts; the city and the SVG
  calendar share `lib/github/calendar.ts`. The hero name sits behind the
  canvas, so nothing around it may open a stacking context. In upright
  windows the products, the method and the stack share a strip of city along
  the top (`app/styles/strip.css`, `Plan.steps` in `scenes.ts`). In wide ones
  everything stands on one grid of twelve columns (`--of-4` to `--of-8` in
  `app/styles/scene.css`). After touching
  any of it, check 1440, 1280x720 and 390 wide (also 390x664, an iPhone with
  Safari's bars out, 844x390, one on its side, and a tablet such as
  1180x820), reduced motion, no WebGL, no JS, and that `/#contact` still
  lands on the section.
- Motion: every animation is reduced-motion gated and stops with the
  header's pause button (`lib/motion.ts`, the CSS variable `--play`). The
  falling drops are an owner request: keep them. Effects are dependency-free
  ports, never pasted with `motion`. Server HTML must keep the real text and
  values. The drawings (`components/artefacts/`) show only real numbers from
  `lib/`: never invent one, and never put secrets, anti-cheat details,
  revenue or player names from the private repos into them.
- Media: `scripts/capture.ts` recaptures the project screenshots
  (aiwizard, buybitcoinsmart, airdropstop and ilusalong24 in dark mode). To
  swap a picture, overwrite `public/projects/<slug>.webp` and update its
  `picture` line in `lib/projects.ts`, the day above all: it is in the
  picture's address, and browsers keep the old picture without a new one.
  Everything else follows. The aiangels
  image is an owner-supplied app screenshot, unblurred by owner decision,
  and is never captured: don't add it back to the capture list.
  `scripts/render-mocks.ts` renders the OG image from a running build.
  Review every capture by eye before committing.
- A project takes an optional `youtubeId` in `lib/projects.ts`: its button
  and the product's own screen in the city both open the player in a dialog
  (`components/trailer.tsx`); the CSP's `frame-src` allows only
  youtube-nocookie.com.
- Contact form sends only when `RESEND_API_KEY` + `CONTACT_TO_EMAIL` are
  set on Vercel; without them it answers 503 by design. Never make it
  fake success.
