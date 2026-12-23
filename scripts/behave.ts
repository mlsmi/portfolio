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

type Setup = {
  width: number;
  height: number;
  touch?: boolean;
  reduced?: boolean;
  plain?: "no-webgl" | "no-js";
  hash?: string;
  /** Milliseconds from one frame to the next, as on a display with that pace. */
  pace?: number;
  /** What a frame with the city in it costs this machine, in milliseconds. */
  cost?: number;
};

async function open(browser: Browser, { width, height, touch, reduced, plain, hash = "", pace = 0, cost = 0 }: Setup) {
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
    ({ pace, cost }) => {
      const ask = window.requestAnimationFrame.bind(window);
      const draw = WebGL2RenderingContext.prototype.drawElementsInstanced;
      let clock = 0;
      let last = 0;
      let drawn = false;
      WebGL2RenderingContext.prototype.drawElementsInstanced = function (...all) {
        drawn = true;
        return draw.apply(this, all);
      };
      window.requestAnimationFrame = (call) =>
        ask((now) => {
          if (now !== last) {
            clock += !last ? 16 : drawn && cost ? cost : pace || Math.min(28, now - last);
            drawn = false;
          }
          last = now;
          call(clock);
        });
    },
    { pace, cost },
  );
  if (plain === "no-webgl") {
    await page.addInitScript(() => {
      const get = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, ...rest: unknown[]) {
        return /webgl/.test(kind) ? null : (get as (...all: unknown[]) => unknown).call(this, kind, ...rest);
      } as typeof get;
    });
  }
  await page.goto(`${base}/${hash}`, { waitUntil: "load" });
  await page.waitForTimeout(1500);
  return { page, errors, close: () => context.close() };
}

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
    if (!at.seen || at.shows < 0.9) {
      await page.waitForTimeout(900);
      at = (await focused(page)) ?? at;
    }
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

/** Which of the three directories shows, by its tab and by what is to be seen: they take turns, or are a row to swipe on a phone. */
const directory = (page: Page) =>
  page.evaluate(() => {
    const named = Array.from(document.querySelectorAll(".trio-tabs button"), (el) => el.getAttribute("aria-pressed")).indexOf("true");
    const seen = Array.from(document.querySelectorAll<HTMLElement>(".trio-item")).findIndex((el) => {
      const box = el.getBoundingClientRect();
      return Number(getComputedStyle(el).opacity) > 0.9 && box.left >= 0 && box.left < innerWidth / 2 && box.top < innerHeight && box.bottom > 0;
    });
    return named === seen ? named : `${seen}, but the tab says ${named}`;
  });

/** A press on each name, and a link from elsewhere on the page. */
async function directories(page: Page, touch?: boolean) {
  const names = page.locator(".trio-tabs button");
  const wrong: string[] = [];
  for (const i of [1, 2, 0]) {
    // Fails by itself where something else would take the press.
    await (touch ? names.nth(i).tap({ timeout: 8000 }) : names.nth(i).click({ timeout: 8000 })).catch(() => {});
    await page.waitForTimeout(2200);
    const at = await directory(page);
    if (at !== i) wrong.push(`pressed ${i}, shows ${at}`);
  }
  await page.evaluate(() => document.querySelector<HTMLElement>('.index a[href="#ilusalong24"]')?.click());
  await page.waitForTimeout(3000);
  const at = await directory(page);
  if (at !== 2) wrong.push(`the link to the third shows ${at}`);
  return wrong;
}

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
  check("desktop, by keyboard: a tool says what it is for and lights its products", says.startsWith("PostgreSQL 7 of the 8 ") && lit === 7, `${lit} lit: ${says}`);

  await page.getByRole("button", { name: "Cut it off" }).focus();
  await page.waitForTimeout(1500);
  await page.keyboard.press("Enter");
  const cut = await page.waitForSelector('.failover-model[data-state="cut"]', { state: "attached", timeout: 4000 }).then(() => true, () => false);
  const whole = await page
    .waitForFunction(() => new Set(Array.from(document.querySelectorAll(".failover-reply i"), (el) => el.getAttribute("data-by"))).size === 2 && !document.querySelector('.failover-reply i[data-by="none"]'), null, { timeout: 20000 })
    .then(() => true, () => false);
  check("desktop, by keyboard: a model is cut off, and the other ends its sentence", cut && whole, { cut, whole });
}

/** Words a visitor can neither see nor scroll to: faded, or cut off at the side. */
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
        shows *= style.display === "none" || style.visibility === "hidden" ? 0 : Number(style.opacity);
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
  const wrong = await directories(page, setup.touch);
  check(`${name}: each directory's name and link show that directory`, wrong.length === 0, wrong);
  if (!setup.touch) await byKeyboard(page);

  const gameplay = page.getByRole("link", { name: /Watch gameplay/i }).first();
  await gameplay.focus();
  await page.keyboard.press("Enter");
  await page.waitForTimeout(500);
  const player = await page.evaluate(() => document.querySelector<HTMLIFrameElement>("dialog[open] iframe")?.src ?? "");
  await page.keyboard.press("Escape");
  await page.waitForTimeout(300);
  const after = await page.evaluate(() => document.querySelectorAll("dialog[open], dialog iframe").length);
  check(`${name}: the gameplay video opens in place and goes away again`, player.startsWith("https://www.youtube-nocookie.com/") && after === 0, { player, after });

  await page.locator("form[action='/api/contact'] button[type=submit]").focus();
  await page.keyboard.press("Enter");
  await page.waitForTimeout(300);
  const form = await page.evaluate(() => ({ bad: document.querySelectorAll('form [aria-invalid="true"]').length, focus: document.activeElement?.getAttribute("name") }));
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
      setTimeout(() => done("never landed"), 15000);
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
      // Three of them take turns.
      const turn = link.closest(".trio-item");
      if (turn) document.querySelectorAll<HTMLElement>(".trio-tabs button")[Array.from(turn.parentElement!.children).indexOf(turn)].click();
      await new Promise((next) => setTimeout(next, turn ? 900 : 400));
      const box = link.getBoundingClientRect();
      if (document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2) !== link) wrong.push(link.dataset.host ?? "?");
    }
    return wrong;
  });
  check("desktop: every product's screen leads to the product", missed.length === 0, missed);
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
    await page.waitForFunction(() => Array.from(document.querySelectorAll(".world-flag")).some((el) => Number(getComputedStyle(el).opacity) > 0.9), null, { timeout: 30000 }).catch(() => {});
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

/** Scrolls on for a while, as a visitor would, and tells what the page made of the machine. */
async function carried(browser: Browser, setup: Setup, seconds: number) {
  const { page, close } = await open(browser, setup);
  for (let i = 0; i < seconds * 10; i++) {
    await page.mouse.wheel(0, i % 40 < 20 ? 60 : -60);
    await page.waitForTimeout(100);
  }
  const { sharp, flat } = await page.evaluate(() => {
    const canvas = document.querySelector<HTMLCanvasElement>(".world-view canvas");
    return { sharp: canvas ? canvas.width / canvas.clientWidth : 0, flat: document.querySelector<HTMLElement>(".world")?.dataset.flat === "true" };
  });
  const words = flat ? await unread(page) : null;
  await close();
  return { sharp, flat, words };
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

  const [saving, weak] = await Promise.all([carried(browser, { ...wide, pace: 34 }, 9), carried(browser, { ...wide, cost: 110 }, 9)]);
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
    await there.page.waitForTimeout(1200);
    const top = await there.page.evaluate(() => document.querySelector("#contact h2")!.getBoundingClientRect().top / innerHeight);
    check(`${name}: /#contact lands on the section`, top > 0 && top < 0.7, top.toFixed(2));
    await there.close();

    const calm = await open(browser, { ...size, reduced: true });
    const still = await calm.page.evaluate(() => ({
      live: document.querySelector<HTMLElement>(".world")?.dataset.live,
      moving: document.getAnimations().filter((a) => a.playState === "running" && a.timeline === document.timeline).length,
    }));
    check(`${name}, reduced motion: the city is one still picture and nothing moves`, still.live === "still" && still.moving === 0, still);
    const read = await unread(calm.page);
    check(`${name}, reduced motion: every word can be read`, read.lost.length === 0 && read.wide <= 0, read);
    await calm.close();

    for (const plain of ["no-webgl", "no-js"] as const) {
      const flat = await open(browser, { ...size, plain });
      if (plain === "no-webgl") check(`${name}, no WebGL: the plain page takes over`, (await flat.page.evaluate(() => document.querySelector<HTMLElement>(".world")?.dataset.flat)) === "true");
      const words = await unread(flat.page);
      check(`${name}, ${plain === "no-js" ? "no JavaScript" : "no WebGL"}: every word can be read`, words.lost.length === 0 && words.wide <= 0, words);
      const pictures = await flat.page.evaluate(() => Array.from(document.querySelectorAll("[data-world-screen]")).filter((el) => el.getBoundingClientRect().height > 60).length);
      check(`${name}, ${plain === "no-js" ? "no JavaScript" : "no WebGL"}: all eight products have their picture`, pictures === 8, String(pictures));
      if (plain === "no-js") {
        const dead = await flat.page.evaluate(() =>
          Array.from(document.querySelectorAll<HTMLElement>("button"))
            .filter((el) => !el.matches("[commandfor], [type=submit]") && el.checkVisibility() && getComputedStyle(el).pointerEvents !== "none")
            .map((el) => (el.getAttribute("aria-label") ?? el.textContent ?? "").trim().slice(0, 30)),
        );
        check(`${name}, no JavaScript: no button that would do nothing`, dead.length === 0, dead);
      }
      await flat.close();
    }
  }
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
