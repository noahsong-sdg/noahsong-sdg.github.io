const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const source = fs.readFileSync(require.resolve('../src/js/project-art.js'), 'utf8');
function fixture(reduced = true, response = new Promise(() => {})) {
  const classes = () => { const values = new Set(); return { add: (...xs) => xs.forEach(x => values.add(x)), remove: (...xs) => xs.forEach(x => values.delete(x)), toggle: (x, on) => on ? values.add(x) : values.delete(x), contains: x => values.has(x) }; };
  const rect = () => ({left:0,top:0,width:40,height:20});
  const art = { getBoundingClientRect: rect, append() {}, dataset: { art: 'tokamak' }, classList: classes(), innerHTML: 'static' };
  const drawer = { hidden: false, classList: classes(), querySelectorAll: () => [] };
  const toggle = { attrs: {}, setAttribute(k,v) { this.attrs[k] = v; }, addEventListener(k,v) { this[k] = v; } };
  const hint = {getBoundingClientRect: rect, textContent:'like what?',classList:classes()};
  const card = { classList: classes(), querySelector: s => s === '.project-drawer' ? drawer : s === '.art-toggle .project-art' ? art : hint, querySelectorAll: () => [toggle] };
  const listeners = new Set();
  const media = { matches: reduced, addEventListener(k,v) { listeners.add(v); }, removeEventListener(k,v) { listeners.delete(v); }, change() { for (const fn of [...listeners]) fn(); } };
  let intersect, fetched = 0, raf = 0;
  response.catch(() => {});
  const frames = new Map();
  vm.runInNewContext(source, {
    matchMedia: () => media,
    document: { querySelectorAll: () => [art], querySelector: () => card, body: {append() {}}, createElement: () => ({setAttribute() {},remove() {},getContext: () => ({})}), currentScript: { src: 'https://example.test/js/project-art.js' } },
    IntersectionObserver: class { constructor(cb) { intersect = cb; } observe() {} },
    scrollX:0, scrollY:0, innerWidth:100, innerHeight:100, devicePixelRatio:1,
    performance: {now: () => 0}, getComputedStyle: () => ({fontSize:'10px',fontFamily:'mono'}),
    fetch: () => { fetched++; return response; }, URL,
    requestAnimationFrame: cb => { frames.set(++raf, cb); return raf; }, cancelAnimationFrame: id => frames.delete(id),
  });
  return { drawer, toggle, card, media, frames, art, fetches: () => fetched, visible: on => intersect([{target: art,isIntersecting: on}]) };
}
function closed(f, value) {
  assert.equal(f.drawer.hidden, value);
  assert.equal(f.toggle.attrs['aria-expanded'], String(!value));
  assert.equal(f.card.classList.contains('is-open'), !value);
}
test('still mode toggles repeatedly without fetching or scheduling animation', () => {
  const f = fixture();
  for (let i = 0; i < 4; i++) { f.toggle.click(); closed(f, i % 2 === 1); }
  f.visible(true);
  assert.equal(f.fetches(), 0); assert.equal(f.frames.size, 0);
});
test('pending, rejected and unsuccessful loads preserve drawer navigation', async () => {
  for (const response of [() => new Promise(() => {}), () => Promise.reject(new Error('offline')), () => Promise.resolve({ok:false})]) {
    const f = fixture(false, response()); f.visible(true);
    await new Promise(resolve => setImmediate(resolve));
    f.toggle.click(); closed(f, false); f.toggle.click(); closed(f, true);
  }
});
test('late load and motion preference changes keep existing open state', async () => {
  let resolve;
  const f = fixture(false, new Promise(r => resolve = r));
  f.visible(true); f.toggle.click(); closed(f, false);
  resolve({ok:true,json: async () => ({tokamak:[['x','a']]})});
  await new Promise(r => setImmediate(r));
  f.visible(true); assert.equal(f.frames.size, 1);
  f.media.matches = true; f.media.change(); assert.equal(f.frames.size, 0);
  f.toggle.click(); closed(f, true);
  f.media.matches = false; f.media.change(); assert.equal(f.fetches(), 1);
  f.visible(false); assert.equal(f.frames.size, 0);
});

test('changing to still mode completes an in-flight drawer and leaves it closable', async () => {
  const f = fixture(false, Promise.resolve({ok:true,json: async () => ({tokamak:[['x','a']]})}));
  f.visible(true); await new Promise(r => setImmediate(r));
  f.toggle.click(); closed(f, false);
  assert.equal(f.frames.size, 2);
  f.media.matches = true; f.media.change();
  await new Promise(r => setImmediate(r));
  assert.equal(f.frames.size, 0);
  f.toggle.click(); closed(f, true);
});
