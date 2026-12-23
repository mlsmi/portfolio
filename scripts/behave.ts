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
import { type Browser, type Page, chromium } from "playwright-core";

const base = (process.argv[2] ?? "http://localhost:3000").replace(/\/$/, "");
const EXECUTABLE = process.env.CHROMIUM ?? "/opt/pw-browsers/chromium";

let failures = 0;
function check(name: string, ok: boolean, detail: unknown = "") {
  const more = typeof detail === "string" ? detail : JSON.stringify(detail);
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${more && !ok ? ` (${more})` : ""}`);
  if (!ok) failures++;
}

type Setup = { width: number; height: number; touch?: boolean; reduced?: boolean; plain?: "no-webgl" | "no-js"; hash?: string };

async function open(browser: Browser, { width, height, touch, reduced, plain, hash = "" }: Setup) {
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
  // up on the city (lib/skyline/governor.ts): its clock goes in short steps.
  await page.addInitScript(() => {
    const ask = window.requestAnimationFrame.bind(window);
    let clock = 0;
    let last = 0;
    window.requestAnimationFrame = (call) =>
      ask((now) => {
        if (now !== last) clock += last ? Math.min(28, now - last) : 16;
        last = now;
        call(clock);
      });
  });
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
    // A slider is laid over the drawing it moves, which shows its focus.
    for (let at = el.matches("input[type=range]") ? el.parentElement : el; at; at = at.parentElement) shows *= Number(getComputedStyle(at).opacity);
    const hit = document.elementFromPoint(Math.min(innerWidth - 1, Math.max(0, box.left + box.width / 2)), box.top + box.height / 2);
    return {
      name: (el.getAttribute("aria-label") || el.textContent || el.getAttribute("name") || el.tagName).trim().slice(0, 40),
      seen: box.bottom > 0 && box.top < innerHeight && box.right > 0 && box.left < innerWidth && !!hit && el.contains(hit),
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

/** The three directories, a row to swipe on a phone: which one shows after a tap on each name. */
async function directories(page: Page) {
  const names = page.locator(".trio-tabs button");
  const shown: string[] = [];
  for (const i of [1, 2, 0]) {
    // Fails by itself where something else would take the tap.
    await names.nth(i).tap({ timeout: 8000 }).catch(() => {});
    await page.waitForTimeout(1200);
    const at = await page.evaluate(() => Array.from(document.querySelectorAll(".trio-tabs button"), (el) => el.getAttribute("aria-pressed")).indexOf("true"));
    shown.push(at === i ? "right" : `tap on ${i + 1}, shows ${at + 1}`);
  }
  return shown;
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
  if (setup.touch) {
    const shown = await directories(page);
    check(`${name}: a tap on a directory's name shows it`, shown.every((one) => one === "right"), shown);
  }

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
      await new Promise((next) => setTimeout(next, 400));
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

async function main() {
  const browser = await chromium.launch({
    executablePath: EXECUTABLE,
    args: ["--no-sandbox", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
  });
  const wide = { width: 1440, height: 900 };
  const phone = { width: 390, height: 844, touch: true };

  await Promise.all([flying(browser, "desktop", wide), flying(browser, "phone", phone)]);
  await details(browser);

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
