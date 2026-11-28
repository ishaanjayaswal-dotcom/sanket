// Router: a slow screen must not overwrite a newer one. `node --test tests/router.test.mjs`
// Uses a tiny fake DOM (root, window, location, document) and screen modules that wait on promises we resolve by hand.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRouter, parseHash } from '../js/app.js';

const deferred = () => { let resolve; const promise = new Promise((r) => { resolve = r; }); return { promise, resolve }; };
const tick = () => new Promise((r) => setImmediate(r));

function fake(routes, extra = {}) {
  const listeners = {};
  const root = { innerHTML: '', writes: 0, querySelector: () => null };
  Object.defineProperty(root, 'innerHTML', {
    get() { return this._h || ''; }, set(v) { this._h = v; this.writes++; }, configurable: true,
  });
  const loc = { hash: '#/', replace(h) { this.hash = h; } };
  const doc = { title: '' };
  const win = {
    scrolled: 0, scrollTo() { this.scrolled++; },
    addEventListener(n, f) { listeners[n] = f; },
  };
  const router = createRouter({ root, win, loc, doc, routes, loadData: async () => ({}), progress: {}, wire: () => {}, ...extra });
  const navigate = async (hash) => { loc.hash = hash; return listeners.hashchange(); };
  return { router, root, loc, doc, win, navigate, listeners };
}

test('parseHash still splits name, params and query', () => {
  const r = parseHash('#/lesson/l1/3?next=x');
  assert.equal(r.name, 'lesson');
  assert.deepEqual(r.params, ['l1', '3']);
  assert.equal(r.query.get('next'), 'x');
});

test('a slow screen that finishes after the learner moved on writes nothing', async () => {
  const gate = deferred();
  const slowMounts = []; const fastMounts = [];
  const routes = {
    '': async () => ({ meta: { title: 'Learn' }, render: () => '<h1>Learn</h1>', mount: () => { fastMounts.push('mount'); return () => fastMounts.push('cleanup'); } }),
    limits: async () => ({
      meta: { title: 'Limits' },
      render: async () => { await gate.promise; return '<h1>Limits</h1>'; },
      mount: () => { slowMounts.push('mount'); return () => slowMounts.push('cleanup'); },
    }),
  };
  const t = fake(routes);
  t.loc.hash = '#/';
  await t.router.start(); // home is drawn
  assert.match(t.root.innerHTML, /Learn/);

  const slow = t.navigate('#/limits'); // starts, waits on the gate
  await tick();
  await t.navigate('#/'); // learner goes back to Learn before the slow screen is ready
  assert.match(t.root.innerHTML, /Learn/);
  const writesBefore = t.root.writes;

  gate.resolve(); // the slow request finally finishes
  await slow;
  await tick();
  assert.match(t.root.innerHTML, /Learn/, 'the page must still be Learn');
  assert.equal(t.doc.title, 'Learn · Sanket', 'the title must still be Learn');
  assert.equal(t.root.writes, writesBefore, 'a stale render must not write the DOM');
  assert.deepEqual(slowMounts, [], 'a stale screen must not mount');
});

test('a stale render that fails shows no error over the current screen', async () => {
  const gate = deferred();
  const routes = {
    '': async () => ({ meta: { title: 'Learn' }, render: () => '<h1>Learn</h1>' }),
    sign: async () => ({ render: async () => { await gate.promise; throw new Error('late failure'); } }),
  };
  const t = fake(routes);
  t.loc.hash = '#/';
  await t.router.start();
  const slow = t.navigate('#/sign/water');
  await tick();
  await t.navigate('#/');
  const warn = console.warn; console.warn = () => {};
  try { gate.resolve(); await slow; await tick(); } finally { console.warn = warn; }
  assert.match(t.root.innerHTML, /<h1>Learn<\/h1>/);
  assert.doesNotMatch(t.root.innerHTML, /could not open/);
});

test('cleanup stays attached to the current mount, and runs once when the learner leaves', async () => {
  const log = [];
  const gate = deferred();
  const routes = {
    '': async () => ({ meta: { title: 'Learn' }, render: () => '<h1>Learn</h1>', mount: () => { log.push('home mount'); return () => log.push('home cleanup'); } }),
    practice: async () => ({ render: async () => { await gate.promise; return '<h1>Practice</h1>'; }, mount: () => { log.push('practice mount'); return () => log.push('practice cleanup'); } }),
  };
  const t = fake(routes);
  t.loc.hash = '#/';
  await t.router.start();
  const slow = t.navigate('#/practice/water');
  await tick();
  assert.deepEqual(log, ['home mount', 'home cleanup']);
  await t.navigate('#/'); // leave before practice finished
  gate.resolve(); await slow; await tick();
  assert.deepEqual(log, ['home mount', 'home cleanup', 'home mount'], 'practice never mounted, so it never needs a cleanup; home is the current mount');
  await t.navigate('#/');
  assert.deepEqual(log, ['home mount', 'home cleanup', 'home mount', 'home cleanup', 'home mount']);
});

test('the latest address always wins, in any finishing order', async () => {
  const g1 = deferred(); const g2 = deferred();
  const routes = {
    '': async () => ({ render: () => '<h1>Learn</h1>' }),
    you: async () => ({ meta: { title: 'You' }, render: async () => { await g1.promise; return '<h1>You</h1>'; } }),
    limits: async () => ({ meta: { title: 'Limits' }, render: async () => { await g2.promise; return '<h1>Limits</h1>'; } }),
  };
  const t = fake(routes);
  t.loc.hash = '#/';
  await t.router.start();
  const a = t.navigate('#/you'); await tick();
  const b = t.navigate('#/limits'); await tick();
  g2.resolve(); await b; await tick(); // the newest finishes first
  assert.match(t.root.innerHTML, /Limits/);
  g1.resolve(); await a; await tick(); // the older one finishes last
  assert.match(t.root.innerHTML, /Limits/, 'older render must not replace the newer one');
  assert.equal(t.doc.title, 'Limits · Sanket');
});

test('a normal navigation still draws, mounts and scrolls', async () => {
  const routes = { '': async () => ({ meta: { title: 'Learn' }, render: () => '<h1>Learn</h1>' }), you: async () => ({ meta: { title: 'You' }, render: () => '<h1>You</h1>', mount: () => () => {} }) };
  const t = fake(routes);
  t.loc.hash = '#/';
  await t.router.start();
  assert.equal(t.win.scrolled, 0, 'first draw does not scroll');
  await t.navigate('#/you');
  assert.match(t.root.innerHTML, /You/);
  assert.equal(t.doc.title, 'You · Sanket');
  assert.equal(t.win.scrolled, 1);
});

// ---------- A4: the camera counts come from the data ----------
import { readFileSync } from 'node:fs';
import { applyCameraReadiness } from '../js/app.js';
import { createProgress } from '../js/engine/progress.js';
import { shell, checkTag } from '../js/ui/kit.js';
import * as limits from '../js/screens/limits.js';
import * as home from '../js/screens/home.js';
import * as you from '../js/screens/you.js';
import * as sign from '../js/screens/sign.js';

const realSigns = () => JSON.parse(readFileSync(new URL('../js/data/signs.json', import.meta.url), 'utf8'));
const course = JSON.parse(readFileSync(new URL('../js/data/lessons.json', import.meta.url), 'utf8'));
const realTemplates = JSON.parse(readFileSync(new URL('../js/data/templates.json', import.meta.url), 'utf8'));
const realThresholds = JSON.parse(readFileSync(new URL('../js/data/thresholds.json', import.meta.url), 'utf8'));
const memStore = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) }; };

function dataFor(templates, thresholds) {
  const signs = realSigns();
  const camera = applyCameraReadiness(signs, templates, thresholds);
  return {
    signs, byId: Object.fromEntries(signs.map((s) => [s.id, s])), lessons: course.lessons,
    lessonById: Object.fromEntries(course.lessons.map((l) => [l.id, l])),
    units: course.units, categories: course.categories, total: signs.length, ...camera,
  };
}
const ctxOf = (data, name, params = []) => ({ data, progress: createProgress(memStore()), today: '2026-11-28', name, params, query: new URLSearchParams() });
const plain = (html) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

test('A4: with no templates no sign is camera-checked, and every sign says watch only', () => {
  const d = dataFor({}, {});
  assert.equal(d.cameraCount, 0);
  assert.equal(d.cameraSigns.length, 0);
  assert.equal(d.people, 0);
  assert.ok(d.signs.every((s) => s.check === 'watch'));
  assert.ok(d.signs.some((s) => s.plannedCheck === 'camera'), 'the plan is kept');
  assert.match(checkTag(d.signs[0]), /Watch only/);
});

const F = [[[0, 0, 0]]]; // one frame: enough for the readiness rule (the matcher's prepare() needs frames)

test('A4: a camera sign needs BOTH examples and a calibrated limit', () => {
  const d = dataFor({ please: [{ person: 'a', frames: F }], hello: [{ person: 'a', frames: F }] }, { please: { got: 0.2, close: 0.4 } });
  assert.deepEqual(d.cameraSigns.map((s) => s.id), ['please']);
  assert.equal(d.cameraCount, 1);
});

test('A4: empty examples and zero or broken limits do not count, the same rule the matcher uses', () => {
  const d = dataFor(
    { please: [{ person: 'a', frames: [] }], hello: [{ person: 'a', frames: F }], yes: [{ person: 'a', frames: F }], no: [{ person: 'a' }] },
    { please: { got: 0.2, close: 0.4 }, hello: { got: 0, close: 0 }, yes: { got: 0.3, close: 0.2 }, no: { got: 0.2, close: 0.4 } },
  );
  assert.equal(d.cameraCount, 0);
  assert.equal(d.examples, 0);
  const u = dataFor({ please: [{ person: 'a', frames: F }] }, { please: { got: 0.2, close: 0.4, uncalibrated: true } });
  assert.equal(u.cameraCount, 0);
});

test('A4: the people count is the fewest people behind any one sign, so "from N people" holds for each sign', () => {
  const ex = (person) => ({ person, frames: F });
  const th = { please: { got: 1, close: 2 }, hello: { got: 1, close: 2 } };
  const uneven = dataFor({ please: [ex('a'), ex('b')], hello: [ex('c')] }, th);
  assert.equal(uneven.people, 1);
  assert.doesNotMatch(limits.examplesText(uneven), /people/);
  const three = dataFor({ please: [ex('a'), ex('b'), ex('c')], hello: [ex('a'), ex('b'), ex('c')] }, th);
  assert.equal(three.people, 3);
  assert.match(limits.examplesText(three), /from at least 3 people/);
  // AUDIT-r3 A4: Water from 2 people, Hello from 3. The text must be true of both signs.
  const twoThree = dataFor({ please: [ex('a'), ex('b')], hello: [ex('a'), ex('b'), ex('c')] }, th);
  assert.equal(twoThree.people, 2);
  assert.equal(limits.examplesText(twoThree), 'Recordings of each sign from at least 2 people.');
  const one = dataFor({ please: [ex('islrtc')], hello: [ex('islrtc')] }, th);
  assert.equal(one.people, 1);
  assert.equal(limits.examplesText(one), 'Recorded examples of each sign.');
  assert.doesNotMatch(limits.examplesText(dataFor({}, {})), /\d/);
});

test('A4: the real data files give a count that matches what is shipped', () => {
  const d = dataFor(realTemplates, realThresholds);
  const want = realSigns().filter((s) => s.check === 'camera' && (realTemplates[s.id] || []).length > 0 && realThresholds[s.id]).length;
  assert.equal(d.cameraCount, want);
});

for (const [label, templates, thresholds] of [['zero camera signs', {}, {}], ['all camera signs', realTemplates, realThresholds]]) {
  test(`A4: every screen that prints the camera count works with ${label}`, async () => {
    const d = dataFor(templates, thresholds);
    const n = d.cameraCount;
    const sh = shell(ctxOf(d, ''), { tab: 'learn', title: 'T', body: '' });
    if (n) assert.match(plain(sh), new RegExp(`The camera checks ${n} of ${d.total} signs`));
    else assert.match(plain(sh), /The camera check is coming/);
    const pages = {
      home: home.render(ctxOf(d, '')),
      limits: await limits.render(ctxOf(d, 'limits')),
      you: you.render(ctxOf(d, 'you')),
      sign: sign.render(ctxOf(d, 'sign', ['water'])),
    };
    for (const [name, html] of Object.entries(pages)) assert.doesNotMatch(plain(html), /NaN|undefined|\b0 of 0\b/, name);
    assert.doesNotMatch(plain(pages.limits), /3 people|three people/);
    if (n) assert.match(plain(pages.limits), new RegExp(`Check ${n} of the ${d.total} signs`));
    else {
      assert.doesNotMatch(plain(pages.limits), /Check \d+ of the/);
      assert.doesNotMatch(pages.sign, /Try it on camera/);
      assert.doesNotMatch(pages.sign + pages.home, /class="tag teal"/, 'no Camera check tag when nothing is camera-checked');
      assert.match(plain(pages.home), /camera check is coming/i);
    }
  });
}
