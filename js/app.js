// Sanket app: loads the data once, then renders one screen per address (location.hash).
// Address shape: #/<route>/<param>/<param>?key=value   e.g. #/lesson/l1/3, #/sign/water, #/practice/water?next=...
// Adding a screen = one line in ROUTES + one module in js/screens/ (see js/screens/README.md).

import { progress, dayKey } from './engine/progress.js';
import { wire, errorState, loadingState } from './ui/kit.js';

/** route name -> screen module. '' is the home (Learn) screen. */
export const ROUTES = {
  '': () => import('./screens/home.js'),
  learn: () => import('./screens/home.js'),
  lesson: () => import('./screens/lesson.js'),
  quiz: () => import('./screens/quiz.js'),
  complete: () => import('./screens/complete.js'),
  practice: () => import('./screens/practice.js'),
  record: () => import('./screens/record.js'),
  interpret: () => import('./screens/interpret.js'),
  speak: () => import('./screens/speak.js'),
  facetoface: () => import('./screens/facetoface.js'),
  dictionary: () => import('./screens/dictionary.js'),
  sign: () => import('./screens/sign.js'),
  you: () => import('./screens/you.js'),
  limits: () => import('./screens/limits.js'),
};

/** Parse "#/lesson/l1/3?next=x" -> {name: 'lesson', params: ['l1', '3'], query: URLSearchParams}. */
export function parseHash(hash) {
  const raw = (hash || '').replace(/^#\/?/, '');
  const [path, qs = ''] = raw.split('?');
  // A broken percent sequence (#/%E0%A4%A) must not throw: keep that part as typed, so the router shows its calm state.
  const decode = (s) => { try { return decodeURIComponent(s); } catch { return s; } };
  const parts = path.split('/').filter(Boolean).map(decode);
  let query;
  try { query = new URLSearchParams(qs); } catch { query = new URLSearchParams(); }
  return { name: parts[0] || '', params: parts.slice(1), query };
}

async function loadJSON(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`);
  return r.json();
}

const hasNumber = (x) => typeof x === 'number' && Number.isFinite(x);

/**
 * The camera only checks a sign that has recorded examples AND a calibrated limit. A sign marked "camera" in signs.json
 * without both is shown as watch only everywhere (sign.check becomes 'watch'; sign.plannedCheck keeps the plan).
 * Returns what the screens print: how many signs the camera checks, and how many people recorded the examples.
 */
export function applyCameraReadiness(signs, templates, thresholds) {
  const t = templates && typeof templates === 'object' ? templates : {};
  const th = thresholds && typeof thresholds === 'object' ? thresholds : {};
  // Same rules as the matcher (js/engine/match.js limits() and prepare()): an example counts only if it has frames,
  // and a limit only if it is a real calibration (got > 0, close >= got, not marked uncalibrated).
  let people = Infinity; // the fewest people behind any one camera sign, so "from N people" is true of every sign
  let examples = 0;
  for (const s of signs) {
    s.plannedCheck = s.plannedCheck || s.check;
    const list = Array.isArray(t[s.id])
      ? t[s.id].filter((e) => e && typeof e === 'object' && Array.isArray(e.frames) && e.frames.length > 0) : [];
    const l = th[s.id];
    const calibrated = !!(l && !l.uncalibrated && hasNumber(l.got) && hasNumber(l.close) && l.got > 0 && l.close >= l.got);
    const ready = s.plannedCheck === 'camera' && list.length > 0 && calibrated;
    s.check = ready ? 'camera' : 'watch';
    if (ready) {
      examples += list.length;
      people = Math.min(people, new Set(list.filter((e) => e.person).map((e) => String(e.person))).size);
    }
  }
  const cameraSigns = signs.filter((s) => s.check === 'camera');
  return { cameraSigns, cameraCount: cameraSigns.length, people: Number.isFinite(people) ? people : 0, examples };
}

/** Everything screens read about signs and lessons. Counts are computed here, never typed in a screen. */
export async function loadData() {
  const [signs, course, labels, templates, thresholds] = await Promise.all([
    loadJSON('js/data/signs.json'), loadJSON('js/data/lessons.json'),
    // Where each clip's burned-in word sits (tools/find_labels.py). Optional: without it nothing is covered.
    loadJSON('clips/labels.json').catch(() => ({})),
    // Recorded examples and calibrated limits. Optional: without them no sign is camera-checked.
    loadJSON('js/data/templates.json').catch(() => ({})),
    loadJSON('js/data/thresholds.json').catch(() => ({})),
  ]);
  for (const s of signs) if (labels[s.id]) s.label = labels[s.id];
  const camera = applyCameraReadiness(signs, templates, thresholds);
  const byId = Object.fromEntries(signs.map((s) => [s.id, s]));
  const lessonById = Object.fromEntries(course.lessons.map((l) => [l.id, l]));
  return {
    signs, byId, lessons: course.lessons, lessonById, units: course.units, categories: course.categories,
    cameraSigns: camera.cameraSigns, cameraCount: camera.cameraCount, people: camera.people, examples: camera.examples,
    total: signs.length,
  };
}

/**
 * The router. `env` is injectable so tests can run it with a tiny fake DOM:
 * { root, win (addEventListener, scrollTo), loc ({hash, replace}), doc ({title}), routes, loadData, progress, wire }.
 */
export function createRouter(env = {}) {
  const { root, win, loc } = env;
  const doc = env.doc || (typeof document !== 'undefined' ? document : { title: '' });
  const routes = env.routes || ROUTES;
  const getData = env.loadData || loadData;
  const store = env.progress || progress;
  const wireRoot = env.wire || wire;
  let data = null;
  let cleanup = null;
  let first = true;

  // Render generation: every render takes a number; only the newest may write the page, mount or show an error.
  // A slow screen that finishes after the learner moved on is dropped, so the title, the page and the address agree.
  let generation = 0;

  async function render() {
    const mine = ++generation;
    const stale = () => mine !== generation;
    const route = parseHash(loc.hash);
    const load = routes[route.name];
    if (typeof cleanup === 'function') { try { cleanup(); } catch { /* screen cleanup must not block navigation */ } }
    cleanup = null;
    if (!load) { loc.replace('#/'); return; }
    try {
      data = data || await getData();
      if (stale()) return;
      const mod = await load();
      if (stale()) return;
      const ctx = { data, progress: store, today: dayKey(), ...route, go: (h) => { loc.hash = h; } };
      const html = await mod.render(ctx);
      if (stale()) return;
      root.innerHTML = html;
      doc.title = (mod.meta && mod.meta.title ? `${typeof mod.meta.title === 'function' ? mod.meta.title(ctx) : mod.meta.title} · ` : '') + 'Sanket';
      wireRoot(root);
      cleanup = mod.mount ? mod.mount(root, ctx) : null;
      if (!first) {
        win.scrollTo(0, 0);
        const h = root.querySelector('h1');
        if (h) { if (!h.hasAttribute('tabindex')) h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); }
      }
      first = false;
    } catch (err) {
      if (stale()) return;
      console.warn('Sanket could not open this screen:', err);
      root.innerHTML = `<main class="main"><div class="wrap narrow">${errorState({ text: 'Sanket could not open this page. Check your connection and try again.' })}</div></main>`;
      root.querySelector('[data-reload]')?.addEventListener('click', (e) => { e.preventDefault(); location.reload(); });
    }
  }

  return {
    render,
    start() {
      root.innerHTML = `<main class="main"><div class="wrap">${loadingState()}</div></main>`;
      win.addEventListener('hashchange', render);
      return render();
    },
  };
}

if (typeof document !== 'undefined' && document.getElementById('root')) {
  createRouter({ root: document.getElementById('root'), win: window, loc: location }).start();
}
