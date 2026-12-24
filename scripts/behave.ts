/**
 * Drives the built page in a real browser and checks what the unit tests
 * cannot: that everything can be reached and read with a keyboard, that the
 * dialogs open, hold focus and give it back, that links land on their
 * section, that the page is whole without motion, WebGL or JavaScript, and
 * that the brief still prints on one sheet.
 * Usage: npx tsx scripts/behave.ts [baseUrl]   (a running build, npm start)
 *
 * It never sends the contact form.
 */
import { existsSync } from "node:fs";

import { type Browser, type Page, chromium } from "playwright-core";

const base = (process.argv[2] ?? "http://localhost:3000").replace(/\/$/, "");
/** The browser that CHROMIUM points at, the one of a cloud session, or else the Chrome on this machine. */
const EXECUTABLE = process.env.CHROMIUM ?? ["/opt/pw-browsers/chromium"].find((path) => existsSync(path));

let failures = 0;
function check(name: string, ok: boolean, detail: unknown = "") {
  const more = typeof detail === "string" ? detail : JSON.stringify(detail);
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${more && !ok ? ` (${more})` : ""}`);
  if (!ok) failures++;
}

/** The page's own clock, in milliseconds: see `open`. */
type Clocked = Window & { clocked?: number; draws?: number };

/** Asks again until the answer is the one hoped for, or time is up: without a graphics card the page takes its time. */
async function settled<T>(ask: () => Promise<T>, good: (answer: T) => boolean, seconds = 8): Promise<T> {
  const end = Date.now() + seconds * 1000;
  let answer = await ask();
  while (!good(answer) && Date.now() < end) {
    await new Promise((next) => setTimeout(next, 250));
    answer = await ask();
  }
  return answer;
}

/** What the script that draws the city can be told by, whatever the build has called it: it brings the shaders. */
const ENGINE = "#version 300 es";

type Setup = {
  width: number;
  height: number;
  touch?: boolean;
  reduced?: boolean;
  /** The page without its city: a browser that cannot draw it or runs no script, or the file that draws it got lost on the way. */
  plain?: "no-webgl" | "no-js" | "no-engine";
  hash?: string;
  /** Milliseconds from one frame to the next, as on a display with that pace. */
  pace?: number;
  /** What a frame with the city in it costs this machine, in milliseconds. */
  cost?: number;
  /** A browser that knows no animations along the scroll, as some still do not. */
  untimed?: boolean;
  /** Nobody is there, and it takes the page this many milliseconds to notice (lib/motion.ts). Else somebody always is. */
  away?: number;
};

async function open(browser: Browser, { width, height, touch, reduced, plain, hash = "", pace = 0, cost = 0, untimed, away = 0 }: Setup) {
  const context = await browser.newContext({
    viewport: { width, height },
    isMobile: touch,
    hasTouch: touch,
    reducedMotion: reduced ? "reduce" : "no-preference",
    javaScriptEnabled: plain !== "no-js",
  });
  const page = await context.newPage();
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    // The analytics script only exists on Vercel.
    if (message.type() === "error" && !/_vercel/.test(message.text() + message.location().url)) errors.push(message.text());
  });
  // Without a graphics card a frame takes long enough for the page to give
  // up on the city (lib/skyline/governor.ts): its clock goes in short steps,
  // or in the steps of the display or the machine that is asked for.
  await page.addInitScript(
    ({ pace, cost, away }) => {
      const later = window.setTimeout.bind(window) as (call: TimerHandler, wait?: number, ...rest: unknown[]) => number;
      if (away) window.setTimeout = ((call: TimerHandler, wait?: number, ...rest: unknown[]) => later(call, wait === 90_000 ? away : wait, ...rest)) as typeof window.setTimeout;
      else window.setInterval(() => window.dispatchEvent(new Event("wheel")), 20_000);
      const ask = window.requestAnimationFrame.bind(window);
      const draw = WebGL2RenderingContext.prototype.drawElementsInstanced;
      let clock = 0;
      let last = 0;
      let drawn = false;
      WebGL2RenderingContext.prototype.drawElementsInstanced = function (...all) {
        drawn = true;
        (window as Clocked).draws = ((window as Clocked).draws ?? 0) + 1;
        return draw.apply(this, all);
      };
      window.requestAnimationFrame = (call) =>
        ask((now) => {
          if (now !== last) {
            clock += !last ? 16 : drawn && cost ? cost : pace || Math.min(24, now - last);
            (window as Clocked).clocked = clock;
            drawn = false;
          }
          last = now;
          call(clock);
        });
    },
    { pace, cost, away },
  );
  if (plain === "no-webgl") {
    await page.addInitScript(() => {
      const get = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, ...rest: unknown[]) {
        return /webgl/.test(kind) ? null : (get as (...all: unknown[]) => unknown).call(this, kind, ...rest);
      } as typeof get;
    });
  }
  const scripts: string[] = [];
  page.on("response", (response) => /\.js(\?|$)/.test(response.url()) && scripts.push(response.url()));
  if (plain === "no-engine") {
    await page.route(/\.js(\?|$)/, async (route) => {
      const response = await route.fetch();
      const body = await response.text();
      await (body.includes(ENGINE) ? route.abort() : route.fulfill({ response, body }));
    });
  }
  if (untimed) {
    await page.route(/\.css(\?|$)/, async (route) => {
      const response = await route.fetch();
      await route.fulfill({ response, body: (await response.text()).replaceAll("animation-timeline", "unknown-timeline") });
    });
    await page.addInitScript(() => {
      const known = CSS.supports.bind(CSS) as (...all: unknown[]) => boolean;
      CSS.supports = (...all: unknown[]) => !String(all[0]).includes("animation-timeline") && known(...all);
    });
  }
  await page.goto(`${base}/${hash}`, { waitUntil: "load" });
  if (plain !== "no-js") await page.waitForSelector(".world:is([data-live], [data-flat])", { state: "attached", timeout: 30000 }).catch(() => {});
  await page.waitForTimeout(1500);
  /** What is still being fetched for a page that goes is of no use to anybody. */
  const close = async () => {
    await page.unrouteAll({ behavior: "ignoreErrors" });
    await context.close();
  };
  return { page, errors, scripts, close };
}

/** Whether one of the scripts that were fetched is the one that draws the city. */
const engineIn = async (page: Page, scripts: string[]) =>
  (await Promise.all(scripts.map(async (url) => (await (await page.request.get(url)).text()).includes(ENGINE)))).some(Boolean);

/** What has focus: whether it is on screen, not faded, and what a finger would meet there. */
const focused = (page: Page) =>
  page.evaluate(() => {
    const el = document.activeElement as HTMLElement | null;
    if (!el || el === document.body) return null;
    // A link that runs over two lines has its middle beside it: its first line, then.
    const box = el.getClientRects()[0] ?? el.getBoundingClientRect();
    let shows = 1;
    // A slider is laid over the drawing it moves, which shows its focus and takes the pointer.
    const drawn = el.matches("input[type=range]") ? el.parentElement! : el;
    for (let at: HTMLElement | null = drawn; at; at = at.parentElement) shows *= Number(getComputedStyle(at).opacity);
    const hit = document.elementFromPoint(Math.min(innerWidth - 1, Math.max(0, box.left + box.width / 2)), box.top + box.height / 2);
    return {
      name: (el.getAttribute("aria-label") || el.textContent || el.getAttribute("name") || el.tagName).trim().slice(0, 40),
      seen: box.bottom > 0 && box.top < innerHeight && box.right > 0 && box.left < innerWidth && !!hit && drawn.contains(hit),
      met: hit ? `${hit.tagName.toLowerCase()}.${hit.getAttribute("class") ?? ""}`.slice(0, 40) : "nothing",
      shows,
    };
  });

async function tabThrough(page: Page) {
  const lost: string[] = [];
  let stops = 0;
  for (let i = 0; i < 160; i++) {
    await page.keyboard.press("Tab");
    await page.waitForTimeout(120);
    let at = await focused(page);
    if (!at) {
      if (stops > 0) break;
      continue;
    }
    // On a phone its words light up once the city has turned to them, which takes a busy machine a while.
    at = (await settled(() => focused(page), (now) => !now || (now.seen && now.shows >= 0.9), 12)) ?? at;
    stops++;
    if (!at.seen || at.shows < 0.9) lost.push(`${at.name}: ${at.seen ? `opacity ${at.shows.toFixed(2)}` : `off screen, or a finger meets ${at.met}`}`);
  }
  return { stops, lost };
}

/** Every dialog opens from its own button, takes focus, and gives it back on Escape. */
async function dialogs(page: Page) {
  const wrong: string[] = [];
  const ids = await page.evaluate(() => Array.from(document.querySelectorAll("dialog.sheet"), (el) => el.id));
  for (const id of ids) {
    const button = page.locator(`button[commandfor="${id}"]`).first();
    if (!(await button.isVisible())) continue;
    await button.focus();
    await page.waitForTimeout(150);
    await page.keyboard.press("Enter");
    await page.waitForTimeout(400);
    const inside = await page.evaluate((id) => {
      const sheet = document.getElementById(id) as HTMLDialogElement;
      return sheet.matches(":modal") && sheet.contains(document.activeElement) && sheet.scrollWidth <= sheet.clientWidth;
    }, id);
    await page.keyboard.press("Escape");
    await page.waitForTimeout(400);
    const back = await page.evaluate((id) => !(document.getElementById(id) as HTMLDialogElement).open && document.activeElement?.getAttribute("commandfor") === id, id);
    if (!inside || !back) wrong.push(`${id}: ${inside ? "focus does not come back" : "does not open, hold focus or fit"}`);
  }
  return { count: ids.length, wrong };
}

/** Each name in the index leads to its product: to where its name stands clear of the header, and of the strip that a phone shows the city in. */
async function index(page: Page) {
  const wrong: string[] = [];
  const ids = await page.evaluate(() => Array.from(document.querySelectorAll<HTMLAnchorElement>(".index a"), (el) => el.hash));
  for (const id of ids) {
    await page.evaluate((id) => document.querySelector<HTMLElement>(`.index a[href="${id}"]`)?.click(), id);
    const at = await settled(
      () =>
        page.evaluate((id) => {
          const name = document.querySelector<HTMLElement>(`${id} h3`)!;
          const box = name.getBoundingClientRect();
          const over = Array.from(document.querySelectorAll('.site-header, [data-world-shield][data-on="true"]'), (el) => el.getBoundingClientRect().bottom);
          let shows = 1;
          for (let el: HTMLElement | null = name; el; el = el.parentElement) shows *= Number(getComputedStyle(el).opacity);
          return { shows, clear: box.top >= Math.max(...over) && box.bottom <= innerHeight };
        }, id),
      ({ shows, clear }) => clear && shows > 0.9,
    );
    if (!at.clear || at.shows <= 0.9) wrong.push(`${id}: ${at.clear ? `opacity ${at.shows.toFixed(2)}` : "covered"}`);
  }
  return { count: ids.length, wrong };
}

/** The town that is picked is the one on the board. */
async function towns(page: Page, touch?: boolean) {
  const names = page.locator(".towns button");
  const wrong: string[] = [];
  // The first view of its section has no board yet.
  await page.locator("#ilusalong24").evaluate((el) => {
    const hold = el.clientHeight - el.querySelector("[data-pin]")!.clientHeight;
    scrollTo({ top: scrollY + el.getBoundingClientRect().top + hold * 0.9, behavior: "instant" });
  });
  await page.waitForTimeout(1000);
  for (const i of [2, 0, 3]) {
    // Fails by itself where something else would take the press.
    await (touch ? names.nth(i).tap({ timeout: 8000 }) : names.nth(i).click({ timeout: 8000 })).catch(() => {});
    const at = await settled(() => names.evaluateAll((all) => all.map((el) => el.getAttribute("aria-pressed")).indexOf("true")), (at) => at === i, 4);
    if (at !== i) wrong.push(`pressed ${i}, shows ${at}`);
  }
  return wrong;
}

/** What a finger picks: a tower keeps its day until the page moves on, and a number turns the strip to the piece that it counts. */
async function taps(page: Page) {
  const tip = page.locator("[data-world-tip]");
  const named = async () => ((await tip.getAttribute("data-on")) === "true" ? await tip.textContent() : null);
  await page.evaluate(() => scrollTo({ top: scrollY + document.querySelector("[data-beat=ride]")!.getBoundingClientRect().top + 150, behavior: "instant" }));
  // Until the camera has come there no tower answers.
  let taps = 0;
  const tap = async () => {
    await page.touchscreen.tap([110, 195, 280][taps++ % 3], 420);
    await page.waitForTimeout(400);
    return named();
  };
  const day = await settled(tap, Boolean, 20);
  await page.waitForTimeout(500);
  const stays = (await named()) === day;
  await page.evaluate(() => scrollBy({ top: 40, behavior: "instant" }));
  const goes = (await settled(named, (text) => !text, 4)) === null;
  check("phone: a tower that is tapped says its day until the page moves on", /contribution/.test(day ?? "") && stays && goes, { day, stays, goes });

  const none = page.locator("[data-world-pick='globe:0']");
  await none.evaluate((el) => scrollTo({ top: scrollY + el.getBoundingClientRect().top - innerHeight * 0.92, behavior: "instant" }));
  await page.waitForTimeout(1500);
  await none.tap();
  const globe = page.locator("[data-world-mark^='globe']");
  const says = await settled(() => globe.evaluate((el) => (Number(getComputedStyle(el).opacity) > 0.5 ? el.textContent : "")), (text) => /no official source/.test(text ?? ""), 15);
  check("phone: a number that is tapped turns the city to what it counts", /no official source/.test(says ?? ""), says);
}

/** Whether a button that went under the city's strip can still be pressed through it. */
const pressedThrough = (page: Page) =>
  page.evaluate(async () => {
    const button = document.querySelector<HTMLElement>("#aiwizard .stop-actions a")!;
    scrollTo({ top: scrollY + button.getBoundingClientRect().top - innerHeight * 0.3, behavior: "instant" });
    await new Promise((next) => setTimeout(next, 900));
    const box = button.getBoundingClientRect();
    return !document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2)?.matches("[data-world-shield]");
  });

/** What only a mouse could reach before: a day of the calendar, a tool of the stack, and the button that cuts a model off. */
async function byKeyboard(page: Page) {
  const days = page.locator(".calendar-keys");
  await days.focus();
  const read = [await days.getAttribute("aria-valuetext")];
  for (const key of ["ArrowLeft", "ArrowUp"]) {
    await page.keyboard.press(key);
    read.push(await days.getAttribute("aria-valuetext"));
  }
  check("desktop, by keyboard: the calendar reads out one day after another", new Set(read).size === 3 && read.every((day) => / on \w+ \d+/.test(day ?? "")), read);

  await page.getByRole("button", { name: "PostgreSQL", exact: true }).focus();
  await page.waitForTimeout(400);
  const says = (await page.locator(".wall-says").innerText()).replace(/\s+/g, " ");
  const lit = await page.locator('.stack-products button[data-on="true"]').count();
  check("desktop, by keyboard: a tool says what it is for and lights its products", says.startsWith("PostgreSQL in 7 of 8 products ") && lit === 7, `${lit} lit: ${says}`);
  await page.keyboard.press("ArrowDown");
  await page.waitForTimeout(400);
  const wall = await page.evaluate(() => {
    const keys = Array.from(document.querySelectorAll<HTMLElement>(".wall button"));
    return { at: document.activeElement?.textContent, stops: keys.filter((key) => key.tabIndex === 0).map((key) => key.textContent).join(), says: document.querySelector(".wall-says b")?.textContent };
  });
  check("desktop, by keyboard: the arrow keys go through the tools, which take the Tab key one press", wall.at === "Supabase" && wall.stops === "Supabase" && wall.says === "Supabase", wall);

  const picks = await page.evaluate(() => {
    const all = Array.from(document.querySelectorAll<HTMLElement>("[data-world-pick], [data-world-block], [data-world-catch]"));
    const mute = all.filter((el) => !(el.matches("button") ? el : el.querySelector("button"))?.matches(":enabled"));
    const lists = Array.from(new Set(Array.from(document.querySelectorAll(".pick-out"), (el) => el.closest("dl, ol")!)));
    const crowded = lists.filter((list) => Array.from(list.querySelectorAll<HTMLElement>(".pick-out")).filter((el) => el.tabIndex === 0).length !== 1);
    return { count: all.length, mute: mute.map((el) => (el.textContent ?? "").trim().slice(0, 30)), lists: lists.length, crowded: crowded.length };
  });
  const held = page.locator('[data-world-pick="rings:2"]');
  await held.getByRole("button").focus();
  const single = await settled(() => held.evaluate((el) => `${el.dataset.on} ${el.querySelector("button")?.getAttribute("aria-pressed")}`), (state) => state === "true true", 4);
  await page.keyboard.press("Enter");
  const heard = await settled(() => page.locator("[data-world-said]").textContent(), Boolean, 4);
  await page.keyboard.press("ArrowUp");
  await page.waitForTimeout(400);
  const next = await page.evaluate(() => {
    const at = document.activeElement?.closest<HTMLElement>("[data-world-pick]");
    return `${at?.dataset.worldPick} ${at?.dataset.on} ${(document.activeElement as HTMLElement | null)?.tabIndex}`;
  });
  const after = await held.getAttribute("data-on");
  check("desktop, by keyboard: every count that lights up a part of the city can be reached, by one press of the Tab key and the arrows", picks.count > 30 && picks.mute.length === 0 && picks.lists === 6 && picks.crowded === 0 && single === "true true" && next === "rings:1 true 0" && after === "false", { ...picks, single, next, after });
  check("desktop, by keyboard: a count that is pressed says what it has lit", heard === "Lit up in the city: 76 held back", heard);

  // The reply is written by the page's own clock, which runs slower than this one.
  await page.getByRole("button", { name: /^Cut off Model [AB]$/ }).focus();
  await page.waitForTimeout(1500);
  await page.keyboard.press("Enter");
  const cut = await page.waitForSelector('.failover-model[data-state="cut"]', { state: "attached", timeout: 4000 }).then(() => true, () => false);
  const whole = await page
    .waitForFunction(() => new Set(Array.from(document.querySelectorAll(".failover-reply i"), (el) => el.getAttribute("data-by"))).size === 2 && !document.querySelector('.failover-reply i[data-by="none"]'), null, { timeout: 90000 })
    .then(() => true, () => false);
  check("desktop, by keyboard: a model is cut off, and the other goes on", cut && whole, { cut, whole });
}

/** Words a visitor can neither see nor scroll to: faded, or cut off at the side. On a phone those of a section the city has not turned to yet are dark until it does: that they light up is for titles() to see. */
const unread = (page: Page) =>
  page.evaluate(() => {
    const lost: string[] = [];
    for (const el of document.querySelectorAll<HTMLElement>("main h2, main h3, main p, main dd, main dt, main a, main button, main label")) {
      if (el.closest("dialog, .sr-only, [aria-hidden], .if-flying, .if-plain, [data-world-tip], .world-view") || !el.textContent?.trim()) continue;
      const box = el.getBoundingClientRect();
      let shows = 1;
      let swiped = false;
      for (let at: HTMLElement | null = el; at; at = at.parentElement) {
        const style = getComputedStyle(at);
        const waits = at.matches('.strip .beat:not(.stop, [data-lit="on"]) .pin, .strip .stop:not([data-lit="on"]) :is(.stop-copy > :not(h3, .stop-actions), .stop-artefact), .catches li:not([data-lit="on"]), li[data-hit="false"] .catch-what');
        shows *= style.display === "none" || style.visibility === "hidden" ? 0 : waits ? 1 : Number(style.opacity);
        swiped ||= style.overflowX === "auto" && at.scrollWidth > at.clientWidth;
      }
      if (shows > 0 && shows < 0.9) lost.push(`${el.textContent.trim().slice(0, 40)}: opacity ${shows.toFixed(2)}`);
      if (shows > 0 && !swiped && box.width > 1 && box.right > document.documentElement.scrollWidth + 1) lost.push(`${el.textContent.trim().slice(0, 40)}: off the side`);
    }
    return { lost, wide: document.documentElement.scrollWidth - innerWidth };
  });

async function flying(browser: Browser, name: string, setup: Setup) {
  const { page, errors, close } = await open(browser, setup);
  check(`${name}: the city runs`, (await page.evaluate(() => document.querySelector<HTMLElement>(".world")?.dataset.live)) === "full");
  const tabs = await tabThrough(page);
  check(`${name}: all ${tabs.stops} stops of the Tab key are in view and take a click`, tabs.stops > 40 && tabs.lost.length === 0, tabs);
  const sheets = await dialogs(page);
  check(`${name}: ${sheets.count} dialogs open, hold focus and give it back`, sheets.count >= 8 && sheets.wrong.length === 0, sheets.wrong);
  const names = await index(page);
  check(`${name}: each of the ${names.count} names in the index leads to its product`, names.count === 8 && names.wrong.length === 0, names.wrong);
  const boards = await towns(page, setup.touch);
  check(`${name}: the board shows the town that is picked`, boards.length === 0, boards);
  if (!setup.touch) {
    // What was pressed last still has the focus: it leaves with its section all the same.
    await page.locator("#method").evaluate((el) => scrollTo({ top: scrollY + el.getBoundingClientRect().top + 120, behavior: "instant" }));
    const shows = () =>
      page.locator(".towns").evaluate((el) => {
        let shows = 1;
        for (let up: Element | null = el; up; up = up.parentElement) shows *= Number(getComputedStyle(up).opacity);
        return shows;
      });
    const left = await settled(shows, (now) => now < 0.05, 6);
    check(`${name}: a town that was picked goes when the page moves on`, left < 0.05, left);
  }
  if (setup.touch) {
    check(`${name}: nothing can be pressed through the city`, !(await pressedThrough(page)));
    await taps(page);
  } else await byKeyboard(page);

  const gameplay = page.getByRole("link", { name: /Watch gameplay/i }).first();
  await gameplay.focus();
  await page.keyboard.press("Enter");
  const player = await settled(() => page.evaluate(() => document.querySelector<HTMLIFrameElement>("dialog[open] iframe")?.src ?? ""), Boolean);
  await page.keyboard.press("Escape");
  const after = await settled(() => page.evaluate(() => document.querySelectorAll("dialog[open], dialog iframe").length), (left) => left === 0);
  check(`${name}: the gameplay video opens in place and goes away again`, player.startsWith("https://www.youtube-nocookie.com/") && after === 0, { player, after });

  await page.locator("form[action='/api/contact'] button[type=submit]").focus();
  await page.keyboard.press("Enter");
  const form = await settled(
    () => page.evaluate(() => ({ bad: document.querySelectorAll('form [aria-invalid="true"]').length, focus: document.activeElement?.getAttribute("name") })),
    ({ bad, focus }) => bad === 3 && focus === "name",
  );
  check(`${name}: an empty form names its three fields and goes to the first`, form.bad === 3 && form.focus === "name", form);
  check(`${name}: no script errors`, errors.length === 0, errors);
  await close();
}

/** The city becomes the calendar without a blink, the products' pictures lead to the products, and the brief is one sheet of A4. */
async function details(browser: Browser) {
  const { page, close } = await open(browser, { width: 1440, height: 900 });
  const landing = await page.evaluate(async () => {
    document.documentElement.style.scrollBehavior = "auto";
    const world = document.querySelector<HTMLElement>(".world")!;
    const section = document.querySelector("#activity")!;
    const days = getComputedStyle(document.querySelector(".calendar-cells")!);
    const landed = new Promise<string>((done) => {
      new MutationObserver(() => world.dataset.landed === "true" && done(`${days.visibility} ${days.opacity}`)).observe(world, { attributeFilter: ["data-landed"] });
      setTimeout(() => done("never landed"), 60000);
    });
    scrollTo(0, section.getBoundingClientRect().top + scrollY - 200);
    await new Promise((next) => setTimeout(next, 900));
    scrollTo(0, section.getBoundingClientRect().top + scrollY + 20);
    return landed;
  });
  check("desktop: the city becomes the calendar without a blink", landing === "visible 1", landing);
  const missed = await page.evaluate(async () => {
    const wrong: string[] = [];
    for (const link of Array.from(document.querySelectorAll<HTMLElement>(".screen-link"))) {
      link.closest("[data-beat]")?.scrollIntoView({ block: "start" });
      let met = false;
      for (let i = 0; i < 20 && !met; i++) {
        await new Promise((next) => setTimeout(next, 150));
        const box = link.getBoundingClientRect();
        met = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2) === link;
      }
      if (!met) wrong.push(link.dataset.host ?? "the video");
    }
    return wrong;
  });
  check("desktop: every product's screen leads to the product, or plays it", missed.length === 0, missed);
  await page.goto(`${base}/brief`, { waitUntil: "load" });
  const sheets = (await page.pdf({ preferCSSPageSize: true })).toString("latin1").match(/\/Type\s*\/Page\b/g)?.length;
  check("the brief prints on one sheet of A4", sheets === 1, String(sheets));
  await close();
}

/** The flag on the record day hangs beside the words at the top of a laptop's window, never over them. */
async function flags(browser: Browser) {
  for (const [width, height] of [
    [1280, 720],
    [1366, 768],
    [1536, 730],
  ]) {
    const { page, close } = await open(browser, { width, height });
    await page.waitForFunction(() => Array.from(document.querySelectorAll(".world-flag")).some((el) => Number(getComputedStyle(el).opacity) > 0.9), null, { timeout: 90000 }).catch(() => {});
    const { up, over } = await page.evaluate(() => {
      const words = Array.from(document.querySelectorAll<HTMLElement>(".hero-caption, .site-header a, .site-header button")).map((el) => ({ el, box: el.getBoundingClientRect() }));
      const flags = Array.from(document.querySelectorAll<HTMLElement>(".world-flag")).filter((el) => Number(getComputedStyle(el).opacity) > 0.1);
      const over = flags.flatMap((flag) => {
        const a = flag.getBoundingClientRect();
        return words.filter(({ box: b }) => b.width && a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom).map(({ el }) => el.textContent?.slice(0, 24));
      });
      return { up: flags.length, over };
    });
    check(`${width}x${height}: the flag in the opening keeps off the words`, up > 0 && over.length === 0, { up, over });
    await close();
  }
}

/** Left alone, the replay goes on from the run to its changed copy, up to where that is refused. Whoever takes the switch keeps what they chose. */
async function replay(browser: Browser) {
  // A slow display: it takes fewer of this machine's frames to get there.
  const { page, close } = await open(browser, { width: 1024, height: 700, pace: 80 });
  await page.evaluate(() => document.querySelector("[data-beat=run]")!.scrollIntoView({ block: "start" }));
  const stopped = () => page.waitForSelector('.tape[data-refused="true"]', { state: "attached", timeout: 90000 }).then(() => true, () => false);
  const refused = await stopped();
  const own = page.getByRole("button", { name: "As I drove it" });
  await own.focus();
  await page.keyboard.press("Enter");
  // To the end of it, and on: it starts again, and not with the other.
  const read = (from: string, to: string) =>
    page.waitForFunction(([from, to]) => { const at = Number(document.querySelector<HTMLInputElement>(".tape input")?.value); return at >= Number(from) && at <= Number(to); }, [from, to], { timeout: 60000 }).then(() => true, () => false);
  const kept = (await read("0", "60")) && (await read("130", "200")) && (await read("0", "60")) && (await own.getAttribute("aria-pressed")) === "true";
  check("left alone, the replay goes on to the changed copy, and a choice is kept", refused && kept, { refused, kept });
  const copy = page.getByRole("button", { name: "One byte changed" });
  await copy.focus();
  await page.keyboard.press("Enter");
  const once = await stopped();
  // Only once all of it is drawn does the reading come to rest.
  await page.waitForFunction(() => Number(document.querySelector<HTMLElement>("[data-world-mark='run:lost']")?.style.opacity) > 0.9, undefined, { timeout: 60000 }).catch(() => {});
  await page.waitForTimeout(700);
  await page.keyboard.press("Enter");
  const twice = (await read("0", "29")) && (await stopped());
  check("a refused copy is read again when it is picked again", once && twice, { once, twice });
  await close();
}

/** With nobody there everything comes to rest, and goes on at the first sign of somebody. */
async function alone(browser: Browser) {
  const { page, close } = await open(browser, { width: 1024, height: 700, away: 1200 });
  await page.evaluate(() => document.querySelector("#aiangels")!.scrollIntoView({ block: "start", behavior: "instant" }));
  const drawing = async () => {
    const count = () => page.evaluate(() => (window as Clocked).draws ?? 0);
    const was = await count();
    await page.waitForTimeout(900);
    return (await count()) - was;
  };
  const [before, rests] = [await drawing(), await settled(drawing, (draws) => draws === 0, 30)];
  await page.mouse.move(300, 300);
  const goes = await settled(drawing, (draws) => draws > 0, 10);
  check("nobody there: the page comes to rest, and goes on at the first sign of somebody", before > 0 && rests === 0 && goes > 0, { before, rests, goes });
  await close();
}

/** Scrolls on for so many seconds of the page's own clock, as a visitor would, and tells what the page made of the machine. */
async function carried(browser: Browser, setup: Setup, seconds: number) {
  const { page, close } = await open(browser, setup);
  const look = () =>
    page.evaluate(() => {
      const canvas = document.querySelector<HTMLCanvasElement>(".world-view canvas");
      return {
        clock: (window as Clocked).clocked ?? 0,
        sharp: canvas ? canvas.width / canvas.clientWidth : 0,
        flat: document.querySelector<HTMLElement>(".world")?.dataset.flat === "true",
      };
    });
  let now = await look();
  const end = now.clock + seconds * 1000;
  for (let i = 0; i < 900 && now.clock < end && !now.flat; i++) {
    await page.mouse.wheel(0, i % 40 < 20 ? 60 : -60);
    await page.waitForTimeout(100);
    now = await look();
  }
  const { sharp, flat } = now;
  // The calendar's labels fade in where the city used to lie.
  const words = flat ? await settled(() => unread(page), (read) => read.lost.length === 0, 5) : null;
  await close();
  return { sharp, flat, words };
}

/** Goes to every title in turn: the ones that are not in full light by the time they are a third of the way down. */
async function titles(page: Page) {
  const all = page.locator("main :is(h2, h3):visible");
  const dark: string[] = [];
  const count = await all.count();
  for (let i = 0; i < count; i++) {
    const light = () =>
      all.nth(i).evaluate((el) => {
        let shows = 1;
        for (let at: Element | null = el; at; at = at.parentElement) shows *= Number(getComputedStyle(at).opacity);
        const box = el.getBoundingClientRect();
        return box.bottom > 0 && box.top < innerHeight ? shows : 0;
      });
    let shows = 0;
    for (const [down, seconds] of [[0.55, 3], [0.35, 12]]) {
      if (shows > 0.9) break;
      await all.nth(i).evaluate((el, down) => scrollBy({ top: el.getBoundingClientRect().top - innerHeight * down, behavior: "instant" }), down);
      shows = await settled(light, (value) => value > 0.9, seconds);
    }
    if (shows <= 0.9) dark.push(`${((await all.nth(i).textContent()) ?? "").trim().slice(0, 30)}: ${shows.toFixed(2)}`);
  }
  return { count, dark };
}

/** What stands in the city is moved without the page's own layout knowing (the shift search engines measure). */
async function steady(browser: Browser, name: string, setup: Setup) {
  const { page, close } = await open(browser, setup);
  await page.evaluate(() => {
    const all: number[][] = [];
    Object.assign(window, { shifts: all });
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries() as unknown as Array<{ startTime: number; value: number; hadRecentInput: boolean }>) if (!entry.hadRecentInput) all.push([entry.startTime, entry.value]);
    }).observe({ type: "layout-shift", buffered: true });
  });
  const end = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
  for (let y = 0; y <= end; y += 200) {
    await page.evaluate((y) => window.scrollTo({ top: y, behavior: "instant" }), y);
    await page.waitForTimeout(120);
  }
  // As it is reported: the worst burst, of at most five seconds and with no gap of one.
  let [worst, sum, from, last] = [0, 0, -Infinity, -Infinity];
  for (const [at, value] of await page.evaluate(() => (window as unknown as { shifts: number[][] }).shifts)) {
    if (at - last > 1000 || at - from > 5000) [sum, from] = [0, at];
    sum += value;
    last = at;
    worst = Math.max(worst, sum);
  }
  check(`${name}: the layout does not shift under the scroll`, worst < 0.08, worst.toFixed(4));
  await close();
}

/** A browser that takes the graphics away: given back, the city goes on; kept, the page does without. */
async function graphics(browser: Browser) {
  const { page, close } = await open(browser, { width: 1280, height: 800 });
  const state = () => page.evaluate(() => [document.querySelectorAll(".world-view canvas").length, document.querySelector<HTMLElement>(".world")!.dataset.live ?? "plain"].join(" "));
  await settled(state, (now) => now === "1 full", 30);
  const long = await page.evaluate(() => document.documentElement.scrollHeight);
  const lose = (back: boolean) =>
    page.evaluate((back) => {
      const canvas = document.querySelector<HTMLCanvasElement>(".world-view canvas")!;
      canvas.dataset.old = "true";
      const lost = canvas.getContext("webgl2")!.getExtension("WEBGL_lose_context")!;
      lost.loseContext();
      if (back) setTimeout(() => lost.restoreContext(), 500);
    }, back);
  await lose(true);
  const anew = () => page.evaluate(() => !!document.querySelector(".world[data-live=full] .world-view canvas:not([data-old])"));
  const back = await settled(anew, Boolean, 20);
  check("graphics lost and given back: the city goes on, and the page keeps its length", back && long === (await page.evaluate(() => document.documentElement.scrollHeight)), await state());
  await lose(true);
  const flat = await settled(() => page.locator(".world[data-flat=true]").count(), (n) => n === 1, 10);
  check("graphics lost again right after: the plain page", flat === 1, await state());
  await close();
}

/** Where nothing can be animated along the scroll the page moves like any other, with the city behind it. */
async function untimed(browser: Browser, name: string, setup: Setup) {
  const { page, errors, close } = await open(browser, { ...setup, untimed: true });
  const live = await page.evaluate(() => document.querySelector<HTMLElement>(".world")?.dataset.live);
  const read = await unread(page);
  check(`${name}, no scroll animations: the city runs, and every word can be read`, live === "full" && read.lost.length === 0 && read.wide <= 0, { live, ...read });
  const seen = await titles(page);
  check(`${name}, no scroll animations: all ${seen.count} titles come up`, seen.count > 12 && seen.dark.length === 0, seen);
  if (!setup.touch) {
    await page.locator("#method").evaluate((el) => scrollTo({ top: scrollY + el.getBoundingClientRect().top + 60, behavior: "instant" }));
    const told = await settled(() => page.locator(".catch-what").evaluateAll((all) => all.filter((el) => Number(getComputedStyle(el).opacity) > 0.9).length), (n) => n === 4, 25);
    check(`${name}, no scroll animations: how each of the four stopped commits ended lights up when it is stopped`, told === 4, told);
  }
  check(`${name}, no scroll animations: no script errors`, errors.length === 0, errors);
  await close();
}

/** On a phone the words pass under a strip of the city, and what that shows goes along with them. */
async function strip(browser: Browser) {
  const { page, close } = await open(browser, { width: 390, height: 844, touch: true });
  const to = (selector: string, down: number) =>
    page.locator(selector).evaluate((el, down) => scrollBy({ top: el.getBoundingClientRect().top - innerHeight * down, behavior: "instant" }), down);
  const light = (words: string) => page.locator(words).first().evaluate((el) => Number(getComputedStyle(el).opacity));
  const pitch = "#aiangels .stop-copy > h3 + div";
  await to("#aiangels-heading", 0.8);
  const waits = await settled(() => light(pitch), (shows) => shows < 0.7, 12);
  const ready = Math.min(await light("#aiangels [data-pin]"), await light("#aiangels h3"), await light("#aiangels .stop-actions"));
  check("phone: a product that waits for its picture has its name and buttons at full strength", ready > 0.95, ready);
  await to("#aiangels-heading", 0.48);
  const shows = await settled(() => light(pitch), (value) => value > 0.95, 12);
  const past = await settled(() => light(".run [data-pin]"), (value) => value < 0.7, 12);
  check("phone: the words that are lit are the ones whose picture is showing", waits < 0.7 && shows > 0.95 && past < 0.7, { waits, shows, past });

  await to("#aiangels .stop-lead", 0.5);
  const caption = page.locator("[data-world-caption].world-caption");
  const told = await settled(() => caption.evaluate((el) => (el.getAttribute("data-on") === "true" ? (el.textContent ?? "").trim() : "")), (says) => says.includes("window"), 20);
  check("phone: once its heading is out of sight, the picture says whose it is", /^AI Angels .*window/.test(told), told);

  await to("#aiangels-heading", 0.48);
  const model = page.locator("[data-world-mark]", { hasText: "Model A" });
  const seen = () => model.evaluate((el) => Number(getComputedStyle(el).opacity));
  const hidden = await settled(seen, (value) => value < 0.05, 20);
  await page.getByRole("button", { name: /^Cut off Model [AB]$/ }).tap();
  const turned = await settled(seen, (value) => value > 0.9, 12);
  check("phone: cutting a model off turns the picture to the two of them", hidden < 0.05 && turned > 0.9, { hidden, turned });

  await page.evaluate(() =>
    document.querySelectorAll<HTMLAnchorElement>(".screen-link").forEach((link) =>
      link.addEventListener("click", (event) => {
        event.preventDefault();
        document.body.dataset.went = link.closest("section")!.id;
      }),
    ),
  );
  await to("#marsrally-heading", 0.5);
  const went = await settled(
    async () => {
      await page.touchscreen.tap(195, 180);
      return page.evaluate(() => document.body.dataset.went ?? "");
    },
    // On the way there it is still the picture of the one before.
    (id) => id === "marsrally",
    20,
  );
  const plays = await page.evaluate(() => !!document.querySelector("#marsrally dialog[open] iframe"));
  check("phone: the picture in the strip leads to its product, and where there is a video plays it", went === "marsrally" && plays, { went, plays });
  await page.keyboard.press("Escape");

  const [last, title, form, facts] = await page.evaluate(() =>
    [".wall", "#contact h2", "#contact form", ".finale-facts"].map((part) => document.querySelector(part)!.getBoundingClientRect()),
  );
  const gaps = [title.top - last.bottom, form.top - title.bottom, facts.top - form.bottom].map(Math.round);
  check("phone: Hire me comes right after the last of the tools, then the form, then the small print", gaps[0] > 0 && gaps[0] < 140 && gaps[1] > 0 && gaps[2] > 0, gaps);
  await page.setViewportSize({ width: 360, height: 640 });
  await page.waitForTimeout(400);
  await page.locator(".site-hire").tap();
  const field = await settled(() => page.locator("#contact input").first().evaluate((el) => Math.round(innerHeight - el.getBoundingClientRect().bottom)), (left) => left >= 8 && left < 640, 12);
  check("phone: the button in the header leads to where the first field can be seen, on a small one too", field >= 8 && field < 640, field);
  await close();
}

/** Nothing hangs over from the gate once the camera has left it, and the last section fits: where "Hire me" lands the page ends, with the button in view. */
async function ending(browser: Browser) {
  const { page, close } = await open(browser, { width: 1440, height: 900, hash: "#method" });
  const stopped = await settled(() => page.locator('[data-world-catch][data-hit="true"]').count(), (n) => n === 4, 60);
  await page.evaluate(() => document.querySelector("#stack")!.scrollIntoView({ behavior: "instant" }));
  await page.waitForTimeout(3000);
  const over = await page.locator('.gate-stops i[data-on="true"]').count();
  check("desktop: the lines to the four stopped commits are gone by the Stack", stopped === 4 && over === 0, { stopped, over });
  const short: string[] = [];
  for (const [width, height] of [[1440, 900], [1366, 768], [1280, 720], [1024, 768]]) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(400);
    const { button, more } = await page.evaluate(() => {
      const section = document.querySelector("#contact")!;
      section.scrollIntoView({ behavior: "instant" });
      return {
        button: innerHeight - section.querySelector("[type=submit]")!.getBoundingClientRect().bottom,
        more: document.documentElement.scrollHeight - innerHeight - scrollY,
      };
    });
    if (button < 24 || more > 1) short.push(`${width}x${height}: ${button.toFixed()} px under the button, ${more.toFixed()} px to go`);
  }
  check("desktop: Hire me lands where the page ends, with the whole form in the window", short.length === 0, short);
  await close();
}

/** Before the script has come the opening is already whole, and nothing of the city's flight shows. */
async function firstPaint(browser: Browser) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  await page.route(/\/_next\/static\/.*\.js/, async (route) => {
    await new Promise((later) => setTimeout(later, 4000));
    await route.continue().catch(() => {});
  });
  await page.goto(`${base}/`, { waitUntil: "commit" });
  await page.waitForSelector(".hero-actions a", { state: "visible" });
  await page.waitForTimeout(900);
  const seen = await page.evaluate(() => ({
    hidden: Array.from(document.querySelectorAll<HTMLElement>(".hero-name, .hero-role, .hero-pitch, .hero-actions a, .hero-proof dd, .hero-caption")).filter((el) => !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })).length,
    early: Array.from(document.querySelectorAll<HTMLElement>(".ride *")).filter((el) => {
      const box = el.getBoundingClientRect();
      return el.textContent?.trim() && box.width > 1 && box.top < innerHeight && box.bottom > 0 && el.checkVisibility({ opacityProperty: true, visibilityProperty: true });
    }).length,
    running: document.querySelector<HTMLElement>(".world")?.dataset.live ?? "not yet",
  }));
  check("before the script: the opening is whole", seen.hidden === 0 && seen.early === 0 && seen.running === "not yet", seen);
  await context.close();

  const lost = await open(browser, { width: 1440, height: 900, plain: "no-engine" });
  const plain = await lost.page.evaluate(() => document.querySelector<HTMLElement>(".world")?.dataset.flat);
  const words = await unread(lost.page);
  check("the script that draws the city never arrives: the plain page takes over, and every word can be read", plain === "true" && words.lost.length === 0, { plain, ...words });
  await lost.close();
}

/** What is written in the city keeps off what is written on the page, on a small laptop too. */
async function labels(browser: Browser) {
  const { page, close } = await open(browser, { width: 1280, height: 800 });
  for (const [id, least] of [["aiangels", 3], ["aiangels-admin", 1], ["agi", 4]] as const) {
    await page.evaluate((id) => document.getElementById(id)!.scrollIntoView({ behavior: "instant" }), id);
    const over = await settled(
      () =>
        page.evaluate((id) => {
          const names = Array.from(document.querySelectorAll("[data-world-mark] > p")).filter((el) => el.checkVisibility({ opacityProperty: true }));
          const hits: string[] = [];
          const walk = document.createTreeWalker(document.getElementById(id)!, NodeFilter.SHOW_TEXT);
          for (let text = walk.nextNode(); text; text = walk.nextNode()) {
            const words = text.textContent!.trim();
            if (!words || text.parentElement!.closest("dialog, .sr-only") || !text.parentElement!.checkVisibility({ opacityProperty: true })) continue;
            const range = document.createRange();
            range.selectNodeContents(text);
            for (const line of range.getClientRects()) {
              for (const el of names) {
                const name = el.getBoundingClientRect();
                const wide = Math.min(name.right, line.right) - Math.max(name.left, line.left);
                const high = Math.min(name.bottom, line.bottom) - Math.max(name.top, line.top);
                if (wide > 1 && high > 1) hits.push(`${el.textContent} on "${words.slice(0, 40)}"`);
              }
            }
          }
          return { names: names.length, hits };
        }, id),
      ({ names, hits }) => names >= least && hits.length === 0,
      12,
    );
    check(`1280x800, ${id}: the labels in the city keep off the words of the page`, over.names >= least && over.hits.length === 0, over);
  }
  await close();
}

async function main() {
  const browser = await chromium.launch({
    ...(EXECUTABLE ? { executablePath: EXECUTABLE } : { channel: "chrome" }),
    args: ["--no-sandbox", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
  });
  const wide = { width: 1440, height: 900 };
  const phone = { width: 390, height: 844, touch: true };

  await Promise.all([flying(browser, "desktop", wide), flying(browser, "phone", phone)]);
  await Promise.all([details(browser), flags(browser), firstPaint(browser)]);
  await Promise.all([replay(browser), ending(browser), alone(browser)]);
  await labels(browser);
  await strip(browser);
  await Promise.all([untimed(browser, "desktop", wide), untimed(browser, "phone", phone)]);

  const [saving, weak] = await Promise.all([carried(browser, { ...wide, pace: 34 }, 5), carried(browser, { ...wide, cost: 110 }, 20)]);
  check("a display of 30 frames a second: the city stays, at full sharpness", !saving.flat && saving.sharp === 1, saving);
  check("a machine too slow for the city: the plain page takes over, and every word can be read", weak.flat && weak.words?.lost.length === 0, weak);

  const lying = await open(browser, { width: 844, height: 390, touch: true });
  const opening = await lying.page.evaluate(() => ({
    under: Array.from(document.querySelectorAll<HTMLElement>(".hero-actions a")).filter((el) => el.getBoundingClientRect().bottom > innerHeight).length,
    wide: document.documentElement.scrollWidth - innerWidth,
  }));
  check("a phone lying on its side: both buttons are in the first window", opening.under === 0 && opening.wide <= 0, opening);
  await lying.close();

  for (const [name, size] of [["desktop", wide], ["phone", phone]] as const) {
    const there = await open(browser, { ...size, hash: "#contact" });
    const landed = (top: number) => top > 0 && top < 0.7;
    const top = await settled(() => there.page.evaluate(() => document.querySelector("#contact h2")!.getBoundingClientRect().top / innerHeight), landed);
    check(`${name}: /#contact lands on the section`, landed(top), top.toFixed(2));
    await there.close();

    const calm = await open(browser, { ...size, reduced: true });
    const still = await calm.page.evaluate(() => ({
      live: document.querySelector<HTMLElement>(".world")?.dataset.live,
      moving: document.getAnimations().filter((a) => a.playState === "running" && a.timeline === document.timeline).length,
      picks: document.querySelectorAll("button.pick-out").length,
    }));
    check(`${name}, reduced motion: the city is one still picture and nothing moves`, still.live === "still" && still.moving === 0, still);
    check(`${name}, reduced motion: no button for what a still picture cannot show`, still.picks === 0, String(still.picks));
    const read = await unread(calm.page);
    check(`${name}, reduced motion: every word can be read`, read.lost.length === 0 && read.wide <= 0, read);
    await calm.close();

    for (const plain of ["no-webgl", "no-js"] as const) {
      const flat = await open(browser, { ...size, plain });
      if (plain === "no-webgl") {
        check(`${name}, no WebGL: the plain page takes over`, (await flat.page.evaluate(() => document.querySelector<HTMLElement>(".world")?.dataset.flat)) === "true");
        check(`${name}, no WebGL: what draws the city is not even fetched`, flat.scripts.length > 3 && !(await engineIn(flat.page, flat.scripts)), `${flat.scripts.length} scripts`);
      }
      const words = await unread(flat.page);
      check(`${name}, ${plain === "no-js" ? "no JavaScript" : "no WebGL"}: every word can be read`, words.lost.length === 0 && words.wide <= 0, words);
      const tight = await flat.page.evaluate(() => Array.from(document.querySelectorAll<HTMLElement>("main button, main .button")).filter((el) => el.checkVisibility() && el.scrollWidth > el.clientWidth + 1).map((el) => el.textContent));
      check(`${name}, ${plain === "no-js" ? "no JavaScript" : "no WebGL"}: every button is as wide as its words`, tight.length === 0, tight.join(" | "));
      const pictures = await flat.page.evaluate(() => Array.from(document.querySelectorAll("[data-world-screen]")).filter((el) => el.getBoundingClientRect().height > 60).length);
      check(`${name}, ${plain === "no-js" ? "no JavaScript" : "no WebGL"}: all eight products have their picture`, pictures === 8, String(pictures));
      if (plain === "no-js") {
        const dead = await flat.page.evaluate(() =>
          Array.from(document.querySelectorAll<HTMLElement>("button"))
            .filter((el) => !el.matches("[commandfor], [type=submit], :disabled") && el.checkVisibility() && getComputedStyle(el).pointerEvents !== "none")
            .map((el) => (el.getAttribute("aria-label") ?? el.textContent ?? "").trim().slice(0, 30)),
        );
        check(`${name}, no JavaScript: no button that would do nothing`, dead.length === 0, dead);
      }
      await flat.close();
    }
  }
  await steady(browser, "desktop", wide);
  await steady(browser, "phone", phone);
  await graphics(browser);
  await browser.close();
  if (failures > 0) {
    console.error(`\n${failures} check(s) failed`);
    process.exit(1);
  }
  console.log("\nThe page behaves");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
