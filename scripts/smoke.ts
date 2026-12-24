/**
 * Post-build smoke check against a running server (local or deployed).
 * Usage: npx tsx scripts/smoke.ts [baseUrl]
 */
const base = (process.argv[2] ?? "http://localhost:3000").replace(/\/$/, "");

let failures = 0;

function check(name: string, ok: boolean, detail = "") {
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` (${detail})` : ""}`);
  if (!ok) failures++;
}

/** The text a visitor can read: no scripts, styles or tags. */
const visible = (html: string) => html.replace(/<(script|style)[\s\S]*?<\/\1>/g, " ").replace(/<[^>]+>/g, " ");

async function page(path: string) {
  const res = await fetch(`${base}${path}`);
  return { status: res.status, html: await res.text() };
}

async function main() {
  const { status, html } = await page("/");
  check("home responds 200", status === 200, String(status));
  check("title present", html.includes("Meelis Mikiver"));
  const h1 = html.match(/<h1[\s\S]*?<\/h1>/)?.[0] ?? "";
  check("hero h1 has the real role text", h1.includes("Full-Stack AI Engineer"));
  for (const anchor of ['id="activity"', 'id="work"', 'id="method"', 'id="stack"', 'id="contact"']) {
    check(`section ${anchor}`, html.includes(anchor));
  }
  // One square per day, drawn as "M x y h v h z" runs in a few paths.
  const calendar = html.match(/class="calendar-cells"[\s\S]*?<\/g>/g)?.join("") ?? "";
  const cells = calendar.match(/M/g)?.length ?? 0;
  check("heatmap has a year of cells", cells >= 360, `${cells} cells`);
  const products = html.match(/<article/g)?.length ?? 0;
  check("eight products", products === 8, `${products} articles`);
  check("every link into the page lands", (html.match(/href="#([a-z0-9-]+)"/g) ?? []).every((link) => html.includes(`id="${link.slice(7, -1)}"`)));
  check("JSON-LD person", html.includes('"@type":"Person"'));
  check("OG image tag", html.includes("/og.png"));
  check("no em or en dashes in page text", !/[\u2013\u2014]/.test(visible(html)));

  const brief = await page("/brief");
  check("brief lists the products", brief.status === 200 && brief.html.includes("Mars Rally Championship") && brief.html.includes("Ilusalong24"), String(brief.status));
  check("no em or en dashes in the brief", !/[\u2013\u2014]/.test(visible(brief.html)));

  const robots = await fetch(`${base}/robots.txt`);
  check("robots.txt", robots.status === 200);
  const sitemap = await page("/sitemap.xml");
  check("sitemap.xml", sitemap.status === 200 && sitemap.html.includes("/brief"));
  // Each product's picture under the address the page asks for, and no other (next.config.ts).
  const pictures = [...new Set(html.match(/\/_next\/image\?url=%2Fprojects[^"\s]+/g) ?? [])].map((src) => src.replaceAll("&amp;", "&"));
  const answers = await Promise.all(pictures.map(async (src) => (await fetch(base + src)).status));
  check("every product picture is served", pictures.length > 0 && answers.every((status) => status === 200), `${answers.length} sizes`);
  const undated = await fetch(`${base}/_next/image?url=${encodeURIComponent("/projects/marsrally.webp")}&w=640&q=75`);
  check("a picture without its day is refused", undated.status === 400, String(undated.status));
  const og = await fetch(`${base}/og.png`);
  check("og.png", og.status === 200 && (og.headers.get("content-type") ?? "").includes("png"));

  // Contact endpoint: malformed body answers 400; GET is 405; the same form
  // without JavaScript is answered by a page. Never sends.
  const bad = await fetch(`${base}/api/contact`, { method: "POST", body: "not json" });
  check("contact rejects malformed body", bad.status === 400, String(bad.status));
  const get = await fetch(`${base}/api/contact`);
  check("contact refuses GET", get.status === 405, String(get.status));
  const plain = await fetch(`${base}/api/contact`, { method: "POST", body: new URLSearchParams({ name: "", email: "", message: "" }), redirect: "manual" });
  const answer = plain.headers.get("location") ?? "";
  check("contact answers a plain form with a page", plain.status === 303 && answer.endsWith("/contact/check"), `${plain.status} ${answer}`);
  check("that page exists", (await page("/contact/check")).status === 200);

  const lost = await page("/no-such-page");
  check("an address with nothing on it says so, and leads back", lost.status === 404 && visible(lost.html).includes("Nothing was built") && lost.html.includes('href="/"'), String(lost.status));

  if (failures > 0) {
    console.error(`\n${failures} smoke check(s) failed`);
    process.exit(1);
  }
  console.log("\nAll smoke checks passed");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
