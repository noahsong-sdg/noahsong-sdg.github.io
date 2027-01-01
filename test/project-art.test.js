const test = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");

const source = fs.readFileSync(require.resolve("../src/js/project-art.js"), "utf8");
const projects = fs.readFileSync(require.resolve("../src/pages/projects.md"), "utf8");
const inline = projects.match(/<script>([\s\S]*?)<\/script>/)[1];
const studies = [...projects.matchAll(/class="project-art sub-art" data-art="(\w+)"/g)].map(m => m[1]);
const output = process.env.SITE_OUTPUT || path.join(__dirname, "../public");
const data = JSON.parse(fs.readFileSync(path.join(output, "js/project-art.json"), "utf8"));
const loaded = { ok: true, json: async () => data };
const flush = () => new Promise(resolve => setImmediate(resolve));

function events() {
  const listeners = {};
  return {
    addEventListener(key, fn) { (listeners[key] ??= new Set()).add(fn); },
    removeEventListener(key, fn) { listeners[key].delete(fn); },
    emit(key) { for (const fn of [...listeners[key] || []]) fn(); },
    count(key) { return listeners[key]?.size || 0; },
  };
}

function element(...classes) {
  const names = new Set(classes);
  return {
    ...events(), attrs: {},
    setAttribute(k, v) { this.attrs[k] = v; },
    click() { this.onclick?.(); this.emit("click"); },
    classList: {
      add: (...xs) => xs.forEach(x => names.add(x)),
      remove: (...xs) => xs.forEach(x => names.delete(x)),
      toggle: (x, on) => on ? names.add(x) : names.delete(x),
      contains: x => names.has(x),
    },
    append() {},
    remove() { this.removed = true; },
  };
}

function recordingCanvas() {
  const ctx = {
    draws: [], transforms: [],
    setTransform(...args) { this.transforms.push(args); },
    clearRect() { this.draws = []; },
    fillText(ch, x, y) {
      assert.ok(this.fillStyle);
      this.draws.push({ ch, x, y, font: this.font });
    },
  };
  return { ...element(), ctx, getContext: type => type === "2d" ? ctx : null };
}

function fixture({ reduced = false, response = Promise.resolve(loaded), blocked = false } = {}) {
  const card = element(), drawer = element(), toggle = element(), hint = element();
  const art = { ...element(), dataset: { art: "tokamak" }, innerHTML: "static",
    getBoundingClientRect: () => ({ left: 10, top: 10, width: 200, height: 160 }) };
  hint.textContent = "like what? ↓";
  hint.getBoundingClientRect = () => ({ left: 250, top: 80, width: 120, height: 18 });
  const subs = studies.map((name, d) => ({
    ...element("sub-art"), dataset: { art: name },
    getBoundingClientRect() {
      assert.equal(drawer.hidden, false, "capture outgoing geometry before collapsing");
      const entering = drawer.classList.contains("assembling") && !drawer.classList.contains("measuring");
      return { left: 20 + d % 3 * 180, top: 190 + Math.floor(d / 3) * 120 - (entering ? 9.6 : 0), width: 144, height: 84 };
    },
  }));
  drawer.parentElement = card;
  drawer.hidden = false;
  drawer.querySelectorAll = () => subs;
  card.contains = node => node === art || subs.includes(node);
  card.querySelectorAll = () => [toggle, hint];
  card.querySelector = s => s === ".project-drawer" ? drawer : s === ".art-toggle .project-art" ? art : hint;
  const still = { ...events(), matches: reduced }, resolutions = [];
  const pending = new Map(), observed = new Set(), canvases = [];
  let intersect, fetched = 0, raf = 0, now = 0;
  const document = {
    ...events(), hidden: false, body: { append: c => canvases.push(c) },
    currentScript: { src: "https://example.test/js/project-art.js" },
    getElementById: id => id === "atom-studies" && drawer,
    querySelectorAll: () => [art, ...subs], querySelector: () => card,
    createElement: tag => tag === "canvas" ? recordingCanvas() : element(),
  };
  const window = vm.createContext({
    ...events(), document, URL, scrollX: 0, scrollY: 0, innerWidth: 800, innerHeight: 800, devicePixelRatio: 1,
    performance: { now: () => now },
    matchMedia(query) {
      if (query.startsWith("(prefers-reduced-motion")) return still;
      assert.match(query, /^\(resolution: /);
      const media = events();
      resolutions.push(media);
      return media;
    },
    IntersectionObserver: class { constructor(cb) { intersect = cb; } observe(target) { observed.add(target); } },
    getComputedStyle: el => ({ fontSize: el === hint ? "13px" : el === art ? "8px" : "6px", fontFamily: "mono", color: el.className }),
    fetch: () => { fetched++; return response; },
    requestAnimationFrame: cb => { pending.set(++raf, cb); return raf; },
    cancelAnimationFrame: id => pending.delete(id),
  });
  const upgrade = () => vm.runInContext(source, window);
  vm.runInContext(inline, window);
  if (!blocked) upgrade();
  return {
    window, document, drawer, toggle, hint, card, art, subs, pending, canvases, resolutions, upgrade,
    fetches: () => fetched,
    visible(on, ...targets) {
      intersect(targets.map(target => {
        assert.ok(observed.has(target));
        return { target, isIntersecting: on };
      }));
    },
    reduce(on) { still.matches = on; still.emit("change"); },
    advance(time) {
      now = time;
      for (const [id, cb] of [...pending]) if (pending.delete(id)) cb(now);
    },
  };
}

function closed(f, value) {
  assert.equal(f.drawer.hidden, value);
  for (const button of [f.toggle, f.hint]) assert.equal(button.attrs["aria-expanded"], String(!value));
  assert.equal(f.card.classList.contains("is-open"), !value);
}

async function ready() {
  const f = fixture();
  f.visible(true, f.card, f.art);
  await flush();
  f.advance(0);
  return f;
}

test("blocked script keeps both controls usable and late upgrade preserves an open disclosure", () => {
  const f = fixture({ blocked: true, reduced: true });
  assert.equal(f.subs.length, 10);
  closed(f, true);
  f.hint.click(); closed(f, false);
  f.toggle.click(); closed(f, true);
  f.toggle.click(); f.upgrade(); closed(f, false);
  f.hint.click(); closed(f, true);
  f.toggle.click(); closed(f, false);
});

test("still mode toggles repeatedly without fetching or scheduling animation", () => {
  const f = fixture({ reduced: true });
  f.visible(true, f.card, f.art);
  for (let i = 0; i < 4; i++) { f.toggle.click(); closed(f, i % 2 === 1); }
  assert.equal(f.fetches(), 0);
  assert.equal(f.pending.size, 0);
});

test("pending, rejected and unsuccessful loads preserve drawer navigation", async () => {
  for (const response of [() => new Promise(() => {}), () => Promise.reject(new Error("offline")), () => Promise.resolve({ ok: false })]) {
    const f = fixture({ response: response() });
    f.visible(true, f.art);
    await flush();
    f.toggle.click(); closed(f, false);
    f.toggle.click(); closed(f, true);
  }
});

test("late load and preference changes preserve open state", async () => {
  let resolve;
  const f = fixture({ response: new Promise(r => { resolve = r; }) });
  f.visible(true, f.art);
  f.toggle.click(); closed(f, false);
  resolve(loaded);
  await flush();
  assert.equal(f.pending.size, 1);
  f.reduce(true); assert.equal(f.pending.size, 0);
  f.toggle.click(); closed(f, true);
  f.reduce(false); assert.equal(f.fetches(), 1);
  f.visible(false, f.art); assert.equal(f.pending.size, 0);
});

test("one torus before impact, then every glyph lands on the untransformed grid", async () => {
  const f = await ready();
  f.hint.click();
  f.visible(true, ...f.subs);
  const [{ ctx }] = f.canvases;
  assert.equal(f.pending.size, 1, "only the flight should run");
  for (const time of [0, 200, 409]) {
    if (time) f.advance(time);
    const torus = ctx.draws.filter(d => d.font === "8px mono");
    assert.equal(torus.length, 384);
    assert.equal(new Set(torus.map(d => [d.x, d.y].join())).size, 384);
  }
  f.advance(610);
  assert.ok(ctx.draws.length > 384);
  f.advance(1025);
  assert.equal(f.canvases[0].removed, true);
  assert.equal(ctx.draws.length, 2019);
  let i = 0;
  for (const art of f.subs) {
    const r = art.getBoundingClientRect();
    const rows = data[art.dataset.art][0][0].split("\n");
    rows.forEach((row, y) => [...row].forEach((ch, x) => {
      if (ch === " ") return;
      const draw = ctx.draws[i++];
      assert.equal(draw.ch, ch);
      assert.ok(Math.abs(draw.x - (r.left + x * 4)) < 0.5);
      assert.ok(Math.abs(draw.y - (r.top + y * 6)) < 0.5);
    }));
  }
  assert.equal(i, ctx.draws.length);
  assert.equal(f.pending.size, 1, "visible studies resume ambient drawing");
});

test("close collapses immediately and renders all outgoing studies plus the heap", async () => {
  const f = await ready();
  f.toggle.click(); f.advance(1025);
  const heap = f.art.innerHTML.replace(/<[^>]+>|\s/g, "");
  assert.match(heap, /^[_.,~=:;-]+$/);
  f.visible(true, ...f.subs);
  f.hint.click();
  closed(f, true);
  const canvas = f.canvases[1];
  assert.equal(f.pending.size, 1);
  assert.equal(canvas.ctx.draws.length, 2019 + heap.length);
  assert.equal(canvas.ctx.draws.slice(2019).map(d => d.ch).join(""), heap);
  f.advance(1600);
  assert.equal(f.pending.size, 1);
  f.advance(2165);
  closed(f, true);
  assert.equal(canvas.ctx.draws.length, data.tokamak[10][0].replace(/\s/g, "").length);
  assert.equal(canvas.removed, true);
  assert.equal(f.art.classList.contains("is-hidden"), false);
});

test("DPR redraw keeps the current geometry, scrolling culls and layout resize ends a flight", async () => {
  const f = await ready();
  f.toggle.click(); f.advance(250);
  const [canvas] = f.canvases;
  const before = canvas.ctx.draws;
  f.window.devicePixelRatio = 2;
  f.resolutions[0].emit("change");
  assert.equal(canvas.width, 1600);
  assert.deepEqual(canvas.ctx.transforms.at(-1), [2, 0, 0, 2, 0, 0]);
  assert.notEqual(canvas.ctx.draws, before);
  assert.deepEqual(canvas.ctx.draws, before);
  f.window.scrollY = 170;
  f.advance(300); assert.equal(canvas.ctx.draws.length, 0);
  f.window.innerWidth = 390; f.window.emit("resize");
  assert.equal(canvas.removed, true);
  assert.equal(f.window.count("resize"), 0);
  assert.ok(f.resolutions.every(media => !media.count("change")));
  assert.equal(f.drawer.classList.contains("assembling"), false);
  closed(f, false);
  f.toggle.click(); closed(f, true);
  f.window.innerWidth = 800; f.window.emit("resize");
  assert.equal(f.canvases[1].removed, true);
  assert.equal(f.art.classList.contains("is-hidden"), false);
});

test("leaving the viewport or hiding the tab finishes the overlay and stops drawing", async () => {
  const f = await ready();
  f.toggle.click();
  f.visible(true, ...f.subs);
  f.visible(false, f.card);
  assert.equal(f.canvases[0].removed, true);
  assert.equal(f.pending.size, 0);
  closed(f, false);
  f.visible(true, f.art, f.card, ...f.subs);
  f.toggle.click();
  f.document.hidden = true; f.document.emit("visibilitychange");
  assert.equal(f.canvases[1].removed, true);
  closed(f, true);
  assert.equal(f.pending.size, 0);
  f.document.hidden = false; f.document.emit("visibilitychange");
  assert.equal(f.pending.size, 1);
});

test("reduced motion during opening, after opening or during closing restores frame zero", async () => {
  for (const phase of ["opening", "open", "closing"]) {
    const f = await ready();
    const intact = f.art.innerHTML;
    f.toggle.click();
    if (phase !== "opening") f.advance(1025);
    if (phase === "closing") f.toggle.click();
    f.reduce(true);
    if (phase !== "closing") {
      assert.notEqual(f.art.innerHTML, intact);
      f.toggle.click();
    }
    closed(f, true);
    assert.equal(f.art.innerHTML, intact);
    assert.equal(f.pending.size, 0);
    assert.ok(f.canvases.every(canvas => canvas.removed));
  }
});
