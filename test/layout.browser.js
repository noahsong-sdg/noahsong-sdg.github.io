// After npm run build: node --test test/layout.browser.js with Playwright and
// its Chromium installed. Serve only local files through request interception.
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");
const { markdown } = require("../lib/markdown");

const output = process.env.SITE_OUTPUT || path.join(__dirname, "../public");
const origin = "https://site.test";
const post = "/writing/superconductors-are-interesting/";
let browser;
before(async () => { browser = await chromium.launch(); });
after(async () => { await browser?.close(); });

async function setup(t, options = {}) {
  const page = await browser.newPage({ reducedMotion: "reduce", ...options });
  t.after(() => page.close());
  await page.route("**/*", route => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) return route.abort();
    const file = path.join(output, url.pathname, url.pathname.endsWith("/") ? "index.html" : "");
    return fs.existsSync(file) ? route.fulfill({ path: file }) : route.abort();
  });
  return page;
}

test("without JS, the ten studies and native footnote destinations remain accessible", async t => {
  const page = await setup(t, { javaScriptEnabled: false });
  await page.goto(origin + "/projects/");
  assert.equal(await page.locator(".drawer-row:visible").count(), 10);
  await page.goto(origin + post);
  await page.locator('a[href="#fn16"]').first().click();
  assert.equal(new URL(page.url()).hash, "#fn16");
  assert.ok(await page.locator("#fn16").isVisible());
});

test("blocked animation script leaves all titles, drawings and both controls usable", async t => {
  const page = await setup(t);
  await page.route("**/js/project-art.js", r => r.abort());
  await page.goto(origin + "/projects/");
  for (const width of [320, 360, 390, 545]) {
    await page.setViewportSize({ width, height: 844 });
    await page.locator(".drawer-hint").click();
    const rows = await page.locator(".drawer-row:visible").evaluateAll(links => links.map(link => {
      const bounds = link.getBoundingClientRect();
      const title = link.querySelector("strong").getBoundingClientRect();
      const art = link.querySelector("pre");
      return title.left >= bounds.left && title.right <= bounds.right && title.bottom <= bounds.bottom
        && art.scrollWidth <= art.clientWidth && art.clientWidth <= link.clientWidth;
    }));
    assert.deepEqual(rows, Array(10).fill(true), String(width));
    await page.locator(".art-toggle").click();
    assert.equal(await page.locator(".drawer-row:visible").count(), 0);
  }
});

test("posts keep native footnotes without sidenote injection", async t => {
  const page = await setup(t);
  await page.setViewportSize({ width: 1120, height: 840 });
  await page.goto(origin + post);
  await page.locator('a[href="#fn16"]').first().click();
  assert.equal(new URL(page.url()).hash, "#fn16");
  assert.equal(await page.locator(".sidenote").count(), 0);
  await page.setViewportSize({ width: 390, height: 844 });
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390);
});

test("long beam post code scrolls locally and all 150 columns of the 404 fit", async t => {
  const page = await setup(t);
  await page.goto(origin + "/writing/is-beam-driven-fusion-dead-in-the-water/");
  for (const width of [390, 768]) {
    await page.setViewportSize({ width, height: 844 });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
    assert.ok(await page.locator(".prose pre").first().evaluate(pre =>
      pre.scrollWidth > pre.clientWidth && getComputedStyle(pre).overflowX === "auto"));
  }
  await page.goto(origin + "/404.html");
  for (const width of [360, 375, 390, 480, 600, 639, 640, 641]) {
    await page.setViewportSize({ width, height: 844 });
    assert.ok(await page.locator(".boullee-wide").evaluate(pre => pre.scrollWidth <= pre.clientWidth), String(width));
  }
});

test("the draft diagram can pan independently and every step preserves the figure height", async t => {
  const draftPath = path.join(__dirname, "../src/posts/why the driven pmi engine matters.md");
  if (!fs.existsSync(draftPath)) { t.skip("local PMI draft not present"); return; }
  const page = await setup(t);
  const draft = fs.readFileSync(draftPath, "utf8");
  const figure = markdown().render(draft.match(/<figure [\s\S]*?<\/figure>/)[0]);
  await page.route(origin + "/draft", r => r.fulfill({ contentType: "text/html",
    body: `<!doctype html><link rel="stylesheet" href="/css/style.css"><main><article class="prose">${figure}</article></main><script src="/js/pmi-loop.js" defer></script>` }));
  await page.goto(origin + "/draft");
  for (const width of [375, 390, 414, 480, 540, 580, 600, 620, 640, 641, 768, 1200]) {
    await page.setViewportSize({ width, height: 844 });
    const heights = await page.locator("button[data-step]").evaluateAll(steps => steps.map(step => {
      step.click();
      return step.closest("figure").getBoundingClientRect().height;
    }));
    assert.equal(heights.length, 5);
    assert.equal(new Set(heights).size, 1, String(width));
    if (width === 390) {
      const stage = page.locator(".if-stage");
      assert.ok(await stage.evaluate(el => el.scrollWidth >= 640 && el.scrollWidth > el.clientWidth
        && getComputedStyle(el).touchAction.includes("pan-y")));
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
    }
  }
  await page.locator("[data-play]").click();
  await page.locator("svg").click();
  assert.equal(await page.locator("[data-play]").getAttribute("aria-pressed"), "true");
  assert.equal(await page.locator("svg").getAttribute("aria-pressed"), null);
  await page.locator("[data-play]").click();
  const clearOfLabel = svg => {
    const label = [...svg.querySelectorAll("text")].find(t => t.textContent.startsWith("250 keV")).getBBox();
    const dots = [...svg.querySelectorAll(".beam-dot circle, .pmi-beam-dot circle")];
    return dots.length === 5 && dots.every(dot => dot.getBBox().x > label.x + label.width);
  };
  assert.ok(await page.locator("svg").evaluate(clearOfLabel));
  await page.setContent(fs.readFileSync(path.join(__dirname, "../src/files/posts/why-the-driven-pmi-engine-matters/fig_feedback_loop_anim.svg"), "utf8"));
  assert.ok(await page.locator("svg").evaluate(clearOfLabel));
});
