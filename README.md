# meelismikiver.com portfolio

Personal portfolio of Meelis Mikiver ([@mlsmi](https://github.com/mlsmi)):
one long page that is a flight through a WebGL city built from the owner's
GitHub year, with every product standing in it as a lit screen, and
`/brief`, the same facts on one page that prints on one sheet of A4.
Next.js 16 (App Router), React 19, TypeScript and Tailwind CSS v4, no
animation or 3D library. Everything prerenders; both pages revalidate daily
(ISR) and `/api/contact` is the one dynamic route.

## Commands

```bash
npm run dev        # dev server
npm run build      # production build
npm start          # serve the production build
npm run lint       # eslint (flat config)
npm run typecheck  # tsc --noEmit
npm test           # unit tests: GitHub stats, live numbers, calendar geometry, camera, route, set pieces, contact form
npm run capture    # re-capture live-site screenshots into public/projects/
npm run smoke      # post-build smoke check: npx tsx scripts/smoke.ts [url]
npm run behave     # the built page in a real browser, a few minutes: npx tsx scripts/behave.ts [url]
```

`npm run behave` uses the Chrome on the machine, or the browser that
`CHROMIUM` points at. It walks the page with the Tab key on a phone and a
desktop, opens every dialog, follows the index to each product, reads the
calendar and the stack by keyboard, watches the replay play by itself, and
looks at the page before its script runs, on a 30 Hz display, on a machine
too slow for the city, on a phone held sideways, in a browser that knows no
scroll animations, without motion, without WebGL and without JavaScript.
Then it prints the brief.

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

The countable numbers beside the products (tools, airdrops, pages,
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

The same checks run in the browser and on the server
(`lib/contact/validate.ts`). Without JS the form posts as a plain one and
lands on `/contact/sent`, `/contact/check`, `/contact/wait` or
`/contact/unavailable`.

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

- `public/projects/<slug>.webp` are captures of the live sites, taken by
  `scripts/capture.ts` (each at the window size in its list, at 2x, saved
  2160 wide as WebP; `--from=<slug>=<url>` takes one from a local copy of a
  site that turns automated browsers away). The AI Angels
  image is an app screenshot supplied by the owner, not captured. The admin
  dashboard has none: `components/admin-dial.tsx` draws its real size to
  count (`scale` in `lib/projects.ts`).
- **To replace a picture**, overwrite the file and update its `picture`
  line in `lib/projects.ts`: size, the day it was taken and, if only a part
  should show, `crop` (and `tall`, a smaller part for phones). The day is
  part of the picture's address, so browsers that kept the old one ask
  again; `next.config.ts` allows only these addresses. The 3D
  screen takes the shape of that part, and the plain page, the light it
  throws on the city and the alt text all follow. `gain` brightens a dark
  picture; `dated` is a count that can be read in it ("676 salons"): the page then
  says what it was that day and what it is now; `glow` is the colour of its light, for a dark page with
  one strong colour whose average says little of that.
- `scripts/render-mocks.ts` renders `public/og.png` from the hero of a
  running build, so the social card is the real city. It also renders
  `aiangels-admin.webp` from `scripts/mock-admin-card.html`, which the page
  no longer uses.
- A product accepts a `youtubeId`: "Gameplay", and the product's screen in
  the city, open the player (privacy-enhanced youtube-nocookie.com) in a
  dialog, and nothing loads from YouTube before that press
  (`components/trailer.tsx`).

## The city

One tower per day of the contribution calendar, as tall as that day's
contributions, one window floor per four. The page is one camera move
through it: the skyline behind the name, a ride through the year, the
landing on the real SVG calendar cell on cell, all eight products at once,
a stop in front of each, the tests and checks as a gate of light over it
all, the whole row again under the stack, and today's end of it, where
"Hire me" stands behind the city as the name did, with an empty plot for
tomorrow that goes up as the form is filled in.

- **The stylesheet composes, the camera follows.** `app/world.css` imports
  one file per section from `app/styles/`, which lay the page out like any
  other. `components/skyline/scenes.ts` reads where the pictures
  (`data-world-screen`), the space for a row or a set piece
  (`data-world-stage`), the calendar and the horizon end up, and solves the
  camera so that what stands in the city is seen exactly there (`fitShot`
  and `calendarShot` in `lib/skyline/camera.ts`). Move something in the CSS
  and the shot moves with it, at any window size. While a stop holds, its
  screen in the city is a link to the product (`.screen-link`).
- **Small print stays dry** (`data-world-dry`, `"words"` for the box around
  an element's children, `"over"` for all of the window down to its end):
  no rain falls through it and no light runs along the floor behind it. A
  section can have two such places.
- `lib/skyline/route.ts`: which section holds the camera at a scroll
  position, and the flights between them. Pure and unit tested, like the
  camera.
- `lib/skyline/dolly.ts`: what the camera rides on along that route. It
  follows the scroll, takes the steps of an upright window by itself, and
  over a long jump it cuts and lands. Tested too.
- `lib/skyline/pieces.ts`: the set pieces, built out of blocks of light
  from the products' own data (`lib/cases/`): a rally run as a road with
  its climbs, AI Angels as a tower with a window for every companion and
  the reply being written on its face (`reply-tower.ts`), the admin's
  pages, routes and pipelines as a wheel, and in front of it the two lanes
  its jobs take to that tower (`lanes.ts`), an import run as a heap of
  tiles that is sorted into stacks (`stacks.ts`), a game's map with every
  building at its height, a globe with the countries lit whose tax guide
  quotes an official source (`globe.ts`), every AI draft a reviewer has read as a ring of
  squares it goes round (`rings.ts`), a board of dots that spells what four
  languages do to a town's name (`dots.ts`), a rack per product with a floor
  for every tool on the wall and the product's own screen on its roof
  (`racks.ts`), and tomorrow's plot.
  `lib/skyline/gate.ts` is the plane of 4,796 checks, whose squares come
  flying from the board of dots (`FLOCK_VS`). All pure and tested.
- `lib/skyline/labels.ts`: names at things that stand close together step
  out of each other's way. The marks on a set piece (`MARKS` in
  `app/page.tsx`) end where the page's own words come up over them.
- `components/skyline/renderer.ts`, `shaders.ts`: plain WebGL2. Instanced
  boxes, a mirrored pass for the wet floor, falling commits that light the
  roof they land on, screens lit by their own pictures, MSAA and bloom. The
  canvas is transparent, so the hero name (DOM text) stands behind the
  towers and the copy in front.
- `components/skyline/skyline.tsx`: what the page holds of the city, its
  labels included. It asks for a WebGL2 context as it loads (`surface.ts`)
  and fetches the engine, a file of its own, only where there is one: a
  browser without WebGL downloads 50 KB less, and if the engine never
  arrives the plain page takes over.
- `components/skyline/engine.ts`: the director. It turns scroll into
  frames and stops drawing when nothing moves or the calendar has landed.
  Scrolling winds whatever moves by itself (`wind` in `route.ts`, `wound`
  in `lib/motion.ts`), so a section that holds still answers to it, and a
  minute and a half after the last sign of a visitor all of that comes to
  rest (`watchVisitor`). A browser may take the graphics away from a page
  in the background: given back within a few seconds the city starts over
  on a new canvas, otherwise the plain page takes over (`onLost`).
  Its crew: `operator.ts` (points the camera), `words.ts` (everything
  textual on the picture), `pictures.ts` (what is on the screens),
  `stagehand.ts` (the set pieces), `gatekeeper.ts` (the gate, and how far
  the towers under it step back), `curtain.ts` (the strip of upright
  windows), `pointer.ts` and `travel.ts` (links and the Tab key).
- `components/pick.tsx`: a count that lights up its part of the city
  (`data-world-pick`) is plain words until the city runs (`lib/city.ts`),
  and then a button. A list of them takes one press of the Tab key and the
  arrows (`lib/roving.ts`), and a press says what it has lit. On phones
  the strip's camera turns to what was picked, and to what any other button
  marked `data-world-acts` does.
- `lib/skyline/drawing.ts`: the same towers and the same camera as a
  drawing the server makes (`app/drawings/city.svg`). The 404 page stands
  in it.
- `lib/skyline/governor.ts`: when frames run slow it draws a few empty
  ones to learn the display's own pace, so a 30 Hz screen keeps its
  sharpness. What is slow beyond that costs resolution first; a machine
  that cannot draw the city at half size gets the plain page.
- `lib/github/calendar.ts`: the cell geometry the SVG and the city share.
  Change it there, never in one of the two.

The layers are name 0, city 2, copy 3; nothing around the name may open a
stacking context. In wide windows every section stands on one grid of twelve
columns (`--of-4` and so on, `app/styles/scene.css`), and on large displays
the root font size grows, and all type and spacing with it
(`app/globals.css`). How the page can be:

| `.world` | When | What shows |
| --- | --- | --- |
| `data-live="full"` | WebGL2 and motion allowed | the flight; sections hold on screen while the camera is on them |
| `data-live="still"` | reduced motion, or a window under 30rem high | ordinary sections, one still 3D frame behind the hero |
| `data-flat` | no WebGL2, or it was lost for good | ordinary sections, an SVG skyline of the same year (`components/year-silhouette.tsx`) |
| neither | no JS | the same as `data-flat` |

A section holds for `--hold` and comes in while the one before still does
(`--lap`), so a flight takes about two thirds of a window. Meanwhile the
name of what comes next flies ahead of it, large, and settles in its place
(`.herald`, a direct child of the `.cascade` it belongs to); the other words
come up where they belong once the camera is almost there and are gone
(`--gone`) before it sets off, so nothing slides across the pictures. That
is scroll-driven CSS on `.pin` and `.beat-copy`; where a browser has none of
it, the pictures travel with the words instead (`stays` in `operator.ts`).
No two flights between the products go the same way (`WAYS`, `WAYS_TALL`),
and each says when what it leaves goes down and what it is for comes up
(`Cue` in `route.ts`). A link that leads further than two windows does not
drag the page through all of them: it jumps, and the camera comes in on the
last of the flight (`approach`).

Four of the products hold for two views, one after the other (`data-acts`):
first their own screen, as large as it goes, beside its name and what it is;
then the camera draws back to what the city has built of their data, and the
story and the figures come in with that. The last of them, a board of
dots, comes apart on the way to the method: they fly over the city and lie
down as the 4,796 squares there. `data-world-near` is the place of
the first view on the page, `RESTS` in `scenes.ts` how long the two rest.

**Upright windows** have no room for a picture beside its words. There a
strip along the top shows the city from the first product to the stack, and
the words pass under it (`app/styles/strip.css`). The camera does not follow
the scroll then: it takes a step when the next words are the ones being
read, from one product to the next, or from a product's own picture to its
set piece (`Plan.steps`, `follow` and `spring` in `route.ts`; how much of the window the strip takes and where a
step is due: `lib/skyline/strip.ts`). What the next step belongs to waits
dimmed below, and what the last one belonged to dims as it goes
(`data-lit`), so picture and words are always about the same thing. Once
a heading has gone under the strip a line on the picture says whose it is
(`data-world-caption`), and a tap on the picture follows its link. Of a
product's story the page shows the line in `lead`; the details sheet has
all of it (AI Angels alone tells its own on the page, in wide windows). With
the last step the strip opens on the whole window again for "Hire me", and
the form comes right under it.

Everything readable is server HTML in all four, the details behind each
product included: those are native dialogs (`components/sheet.tsx`), which
open and close without a script where the browser knows `commandfor`. The
room the flight needs is reserved in CSS from the first paint (`--air`;
nothing that takes up room may wait for `data-live`), so links like
`/#contact` land where they should. A pause button in the header stops
everything that moves by itself (`lib/motion.ts`). In forced colours the
page takes the reader's (`app/styles/forced.css`).

## The drawings

With each product goes a drawing of the one thing that makes it different,
made from that product's own data (`lib/cases/`, which says where each
figure comes from; the components are in `components/artefacts/`): a real
run as the Mars Rally server receives it, which the rover drives in the
city as the tape plays (`lib/run-clock.ts`), an import run of aiwizard tool
by tool, the Alien Goats world and where its enemies live, the 232 countries
of buybitcoinsmart, the drafts AirdropStop's reviewer passed or held back,
the town names of Ilusalong24. Where the city runs, these stand in it, and
the page adds the counts under them. What happens at AI Angels when a model
fails is a diagram and says so (`lib/failover.ts`, `lib/reply.ts`). The
method section's four catches and the 4,796 tests and checks come from
`lib/cases/` too. All of it is read by hand from private repositories, so it
carries a date and does not refresh by itself; neither do the per-product
weeks under the calendar (`lib/github/product-days.json`).

The countries on the globe (`lib/cases/globe.json`, a grid of two degrees)
are drawn from Natural Earth, which is in the public domain. The page
without the city shows the same grid laid flat (`app/drawings/world.svg`),
and Alien Goats' map as well (`app/drawings/bay.svg`).

The display face is Archivo (OFL, `app/fonts/`), one weight, subset to a
20 KB file with its width axis, which the hero name uses: letters widen near
the pointer while the line keeps its length.

## Content

Copy and data live in `lib/site-config.ts`, `lib/facts.ts` (what the
owner is open to, and the public links that anyone can check the page
against), `lib/projects.ts`, `lib/notes.ts` (what a product's "All details"
says beyond its stop: decisions and features), `lib/cases/`,
`lib/stack.ts` (what each tool on the wall does in one of the products) and
`lib/skills.ts`. A public e-mail address goes into `email` in
`lib/site-config.ts`: while that is empty, the page and the brief show
none. How many of the eight products list a tool in their `stack` decides
where it is: the most used is the ground floor of every rack and the lowest
line of the wall. In a wide window each name stands level with its floor
(`data-world-rows` in `words.ts`). Countable project metrics are live (see
"Live project numbers"); static ones that can grow use floors ("~800"), and
measured results ("0.78 s, was 2.97") are read in the product's own notes,
with the story behind them in `lib/notes.ts`. The brief reads the same files,
so it never says anything else.

Each product's commit and PR counts (`contributions` in `lib/projects.ts`)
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
