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
  const parts = path.split('/').filter(Boolean).map(decodeURIComponent);
  return { name: parts[0] || '', params: parts.slice(1), query: new URLSearchParams(qs) };
}

async function loadJSON(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`);
  return r.json();
}

/** Everything screens read about signs and lessons. Counts are computed here, never typed in a screen. */
export async function loadData() {
  const [signs, course, labels] = await Promise.all([
    loadJSON('js/data/signs.json'), loadJSON('js/data/lessons.json'),
    // Where each clip's burned-in word label sits (tools/find_labels.py). Optional: without it nothing is covered.
    loadJSON('clips/labels.json').catch(() => ({})),
  ]);
  for (const s of signs) if (labels[s.id]) s.label = labels[s.id];
  const byId = Object.fromEntries(signs.map((s) => [s.id, s]));
  const lessonById = Object.fromEntries(course.lessons.map((l) => [l.id, l]));
  const cameraSigns = signs.filter((s) => s.check === 'camera');
  return {
    signs, byId, lessons: course.lessons, lessonById, units: course.units, categories: course.categories,
    cameraSigns, cameraCount: cameraSigns.length, total: signs.length,
  };
}

const root = document.getElementById('root');
let data = null;
let cleanup = null;
let first = true;

async function render() {
  const route = parseHash(location.hash);
  const load = ROUTES[route.name];
  if (typeof cleanup === 'function') { try { cleanup(); } catch { /* screen cleanup must not block navigation */ } }
  cleanup = null;
  if (!load) { location.replace('#/'); return; }
  try {
    data = data || await loadData();
    const mod = await load();
    const ctx = { data, progress, today: dayKey(), ...route, go: (h) => { location.hash = h; } };
    root.innerHTML = await mod.render(ctx);
    document.title = (mod.meta && mod.meta.title ? `${typeof mod.meta.title === 'function' ? mod.meta.title(ctx) : mod.meta.title} · ` : '') + 'Sanket';
    wire(root);
    cleanup = mod.mount ? mod.mount(root, ctx) : null;
    if (!first) {
      window.scrollTo(0, 0);
      const h = root.querySelector('h1');
      if (h) { if (!h.hasAttribute('tabindex')) h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); }
    }
    first = false;
  } catch (err) {
    console.warn('Sanket could not open this screen:', err);
    root.innerHTML = `<main class="main"><div class="wrap narrow">${errorState({ text: 'Sanket could not open this page. Check your connection and try again.' })}</div></main>`;
    root.querySelector('[data-reload]')?.addEventListener('click', (e) => { e.preventDefault(); location.reload(); });
  }
}

root.innerHTML = `<main class="main"><div class="wrap">${loadingState()}</div></main>`;
window.addEventListener('hashchange', render);
render();
