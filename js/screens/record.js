// Record examples of a sign, #/record/<signId> (and #/record: pick a sign). Used by step S6.
// One person (p1..p6, never a name) signs a camera sign 5 times; each take keeps about 30 frames of hand points
// (normalised, so no picture of anyone) and the share of frames that had hands. Takes live in this browser
// (localStorage "sanket.rec.v1") until "Download recordings" saves sanket-recordings-<person>.json:
//   {person, takes: [{signId, take, frames: [[[x,y,z] x21 (or x43)] ...], seen}]}
// eval/build_templates.mjs turns those files into js/data/templates.json. No video is stored or sent anywhere.
import { shell, esc, ic, emptyState } from '../ui/kit.js';
import * as hands from '../engine/landmarks.js';
import { normalise, vecToPoints } from '../engine/normalise.js';
import { seen } from '../engine/match.js';
import { thin, drawHands, cameraProblem, COUNT_FROM, CAPTURE_MS, CAPTURE_FRAMES } from './practice.js';

// app.js turns a camera sign without examples or a calibrated limit into check 'watch' and keeps the plan in
// plannedCheck. Recording is how such a sign gets its examples, so this page goes by the plan.
const plannedCamera = (s) => (s.plannedCheck || s.check) === 'camera';

export const meta = { title: 'Record examples', tab: 'learn' };

export const STORE_KEY = 'sanket.rec.v1';
export const PEOPLE = ['p1', 'p2', 'p3', 'p4', 'p5', 'p6'];
export const TAKES = 5;
const LOW_SEEN = 0.5; // under this share of frames with hands the take is flagged

// ---------- the store: {person, takes: [{person, signId, take, frames, seen}]} ----------
function readStore() {
  try {
    const s = JSON.parse(localStorage.getItem(STORE_KEY) || 'null');
    if (s && Array.isArray(s.takes)) return { person: PEOPLE.includes(s.person) ? s.person : PEOPLE[0], takes: s.takes };
  } catch { /* private window or damaged: start empty */ }
  return { person: PEOPLE[0], takes: [] };
}
let memoryOnly = null; // when localStorage refuses (private window, full), keep takes for this visit only
function writeStore(s) {
  if (memoryOnly) { memoryOnly = s; return true; }
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(s));
    return true;
  } catch {
    memoryOnly = s;
    return false;
  }
}
const load = () => memoryOnly || readStore();

const takesOf = (s, person, signId) => s.takes.filter((t) => t.person === person && t.signId === signId);
const countOf = (s, person) => s.takes.filter((t) => t.person === person).length;
const pct = (x) => `${Math.round(x * 100)}%`;

/** The file a person downloads: {person, takes: [{signId, take, frames, seen}]}. */
export function recordingsFile(s, person) {
  return {
    person,
    takes: s.takes.filter((t) => t.person === person)
      .map(({ signId, take, frames, seen: sn }) => ({ signId, take, frames, seen: sn })),
  };
}

export function render(ctx) {
  const id = ctx.params[0];
  if (id && !ctx.data.byId[id]) {
    return shell(ctx, { tab: 'learn', title: 'Record examples', back: '#/record', body: emptyState({ icon: 'hand', title: 'No sign here', text: 'This sign does not exist.', action: '<a class="btn pri" href="#/record">Pick a sign</a>' }) });
  }
  const sign = id ? ctx.data.byId[id] : null;
  if (sign && !plannedCamera(sign)) {
    return shell(ctx, { tab: 'learn', title: 'Record examples', back: '#/record', body: emptyState({ icon: 'camera', title: `${esc(sign.word)} is watch only`, text: 'Only camera-checked signs need recorded examples.', action: '<a class="btn pri" href="#/record">Pick a sign</a>' }) });
  }
  const cam = sign ? `<div class="cam rcam" data-cam>
      <video class="feed" muted playsinline aria-label="Your camera, mirrored"></video>
      <canvas class="hands" aria-hidden="true"></canvas>
      <div class="ctop"><span class="cpill off" data-pill><span class="dot"></span><span data-pilltext>Starting the camera</span></span>
        <span class="cpill">${ic('shield', 'width:14px;height:14px')}Video stays on this device</span></div>
      <div class="pip"><video src="${esc(sign.clip)}" poster="${esc(sign.poster)}" muted playsinline loop autoplay aria-label="ISL clip of the sign ${esc(sign.word)}"></video></div>
      <div class="count" data-count aria-hidden="true"></div></div>` : '';
  const body = sign
    ? `<div class="rec-wrap"><div>${cam}<p class="muted small mt8">Sign it like the clip in the corner. Each take is a 3, 2, 1 and then about ${CAPTURE_MS / 1000} seconds. Only hand points are saved, never video.</p></div>
        <div data-panel></div></div>`
    : '<div data-panel></div>';
  return shell(ctx, { tab: 'learn', title: sign ? `Record ${esc(sign.word)}` : 'Record examples', back: sign ? '#/record' : '#/', body });
}

export function mount(root, ctx) {
  const id = ctx.params[0];
  const sign = id ? ctx.data.byId[id] : null;
  const panel = root.querySelector('[data-panel]');
  if (!panel) return null;
  if (id && (!sign || !plannedCamera(sign))) return null;
  const life = new AbortController();
  let alive = true;
  let timers = [];
  const later = (fn, ms) => { const t = setTimeout(() => { if (alive) fn(); }, ms); timers.push(t); return t; };
  const stopTimers = () => { timers.forEach((t) => clearTimeout(t)); timers = []; };
  let busy = false; // counting or capturing
  let note = ''; // one line under the buttons
  let seenAt = 0;
  let frames = null;
  let problem = null;
  let camState = 'starting';

  const cam = root.querySelector('[data-cam]');
  const video = cam && cam.querySelector('video.feed');
  const canvas = cam && cam.querySelector('canvas.hands');
  const pill = cam && cam.querySelector('[data-pill]');
  const pillText = cam && cam.querySelector('[data-pilltext]');
  const count = cam && cam.querySelector('[data-count]');
  const setPill = (text, live) => { if (!pill) return; pillText.textContent = text; pill.classList.toggle('off', !live); };

  const peopleButtons = (s) => `<div class="rec-people" role="group" aria-label="Who is signing">${PEOPLE.map((p) =>
    `<button type="button" data-person="${p}" aria-pressed="${p === s.person}">${p}</button>`).join('')}</div>`;

  const tools = (s) => `<div class="rec-actions"><button class="btn quiet sm" type="button" data-act="download"${countOf(s, s.person) ? '' : ' disabled'}>${ic('copy')}Download recordings</button>
      <button class="btn ghost sm" type="button" data-act="clear"${countOf(s, s.person) ? '' : ' disabled'}>Clear ${s.person}</button></div>
      <p class="muted small mt8" data-note role="status" aria-live="polite">${esc(note)}</p>`;

  function paintPicker() {
    const s = load();
    const planned = ctx.data.signs.filter(plannedCamera); // recording is how a planned camera sign gets its first examples
    const list = planned.map((g) => {
      const n = takesOf(s, s.person, g.id).length;
      return `<a class="chip${n >= TAKES ? ' on' : ''}" href="#/record/${esc(g.id)}">${esc(g.word)}<span class="n">${n} of ${TAKES}</span></a>`;
    }).join('');
    panel.innerHTML = `<section class="card"><div class="label">Who is signing</div><div class="mt8">${peopleButtons(s)}</div>
      <p class="muted small mt8">Pick p1, p2, p3 and so on. No names are stored.</p></section>
      <section class="card mt16"><div class="label">Pick a sign · ${planned.length} camera signs</div><div class="chips mt8">${list}</div>
      <p class="muted small mt12">${TAKES} takes of each sign. People ${PEOPLE[0]} to ${PEOPLE[PEOPLE.length - 1]} are only labels.</p></section>
      <section class="card mt16"><div class="label">Recordings on this device</div><p class="mt8">${esc(s.person)} has ${countOf(s, s.person)} takes saved here.</p>${tools(s)}</section>`;
  }

  function paintSign() {
    const s = load();
    const mine = takesOf(s, s.person, id);
    const byNo = new Map(mine.map((t) => [t.take, t]));
    const firstEmpty = Array.from({ length: TAKES }, (_, i) => i + 1).find((n) => !byNo.has(n)) || 0;
    const slots = Array.from({ length: TAKES }, (_, i) => {
      const n = i + 1;
      const t = byNo.get(n);
      if (!t) return `<div class="take${n === firstEmpty ? ' now' : ''}"><b>${n}</b><span>${n === firstEmpty ? 'next' : 'empty'}</span></div>`;
      const low = t.seen < LOW_SEEN;
      return `<div class="take ${low ? 'low' : 'done'}"><b>${n}</b><span data-seen="${n}">${pct(t.seen)}</span><button type="button" data-redo="${n}"${busy ? ' disabled' : ''}>Redo</button></div>`;
    }).join('');
    const last = mine.length ? mine[mine.length - 1] : null;
    const lowLast = last && last.seen < LOW_SEEN;
    const label = firstEmpty ? `Record take ${firstEmpty}` : `All ${TAKES} takes done`;
    const dis = busy || !firstEmpty || camState !== 'live' ? ' disabled' : '';
    panel.innerHTML = `<div class="label">Who is signing</div><div class="mt8">${peopleButtons(s)}</div>
      <div class="label mt20">${esc(sign.word)} · ${mine.length} of ${TAKES} takes</div><div class="takes" role="list">${slots}</div>
      <p class="rec-share" role="status" aria-live="polite">${last ? `Take ${last.take}: hands in ${pct(last.seen)} of frames.${lowLast ? ' That is too few. Redo it with your hands in view.' : ''}` : 'Each take shows the share of frames where the camera saw your hands.'}</p>
      <div class="rec-actions"><button class="btn pri" type="button" data-act="take"${dis}>${esc(label)}${firstEmpty ? ic('play') : ''}</button>
        ${!firstEmpty ? `<a class="btn quiet" href="#/record">Next sign${ic('arrow')}</a>` : ''}</div>
      ${tools(s)}`;
  }

  function showProblem(code) {
    camState = 'problem';
    problem = cameraProblem(code);
    if (cam) cam.classList.toggle('off', true);
    setPill('Camera off', false);
    panel.innerHTML = `<div class="state error" data-problem="${esc(code)}"><span class="k">${ic('camera')}</span><h2>${esc(problem.title)}</h2><p class="muted">${esc(problem.text)}</p>
      <div class="rec-actions"><button class="btn pri" type="button" data-act="retry">${ic('replay')}Try again</button><a class="btn ghost" href="#/record">Back</a></div></div>`;
  }

  const paint = () => (sign ? (camState === 'problem' ? null : paintSign()) : paintPicker());

  function onFrame(list, meta) {
    window.__fps = meta && meta.fps;
    if (list.length) seenAt = performance.now();
    if (!busy) setPill(performance.now() - seenAt < 700 ? 'Hand seen' : 'No hands yet', performance.now() - seenAt < 700);
    drawHands(canvas, video, list);
    if (frames) frames.push(list);
  }

  async function begin() {
    camState = 'starting';
    if (cam) cam.classList.toggle('off', false);
    setPill('Starting the camera', false);
    paintSign();
    try {
      await hands.start(video, onFrame);
    } catch (err) {
      if (alive && !(err && err.code === 'cancelled')) showProblem(err && err.code ? err.code : 'camera-failed'); // cancelled: a newer start owns the screen now
      return;
    }
    if (!alive) return;
    camState = 'live';
    setPill('Camera on', true);
    paintSign();
  }

  function takeNow(redo) {
    if (busy || camState !== 'live') return;
    const s = load();
    const mine = takesOf(s, s.person, id);
    const taken = new Set(mine.map((t) => t.take));
    const n = redo || Array.from({ length: TAKES }, (_, i) => i + 1).find((k) => !taken.has(k));
    if (!n) return;
    busy = true;
    note = '';
    paintSign();
    let c = COUNT_FROM;
    cam.classList.toggle('counting', true);
    const tick = () => {
      if (c === 0) {
        count.textContent = '';
        cam.classList.toggle('counting', false);
        cam.classList.toggle('capturing', true);
        setPill('Sign now', true);
        frames = [];
        later(() => done(n), CAPTURE_MS);
        return;
      }
      count.textContent = String(c);
      c -= 1;
      later(tick, 1000);
    };
    tick();
  }

  function done(n) {
    const got = thin(frames || [], CAPTURE_FRAMES);
    frames = null;
    cam.classList.toggle('capturing', false);
    busy = false;
    const s = load();
    const share = got.length ? seen(got, sign.hands || 1) : 0;
    const row = {
      person: s.person, signId: id, take: n,
      frames: got.map((h) => vecToPoints(normalise(h))),
      seen: Math.round(share * 100) / 100,
    };
    s.takes = s.takes.filter((t) => !(t.person === s.person && t.signId === id && t.take === n));
    s.takes.push(row);
    s.takes.sort((a, b) => a.take - b.take);
    note = writeStore(s) ? '' : 'This browser would not save the takes. Download them before you leave this page.';
    paintSign();
  }

  function download() {
    const s = load();
    const file = recordingsFile(s, s.person);
    const url = URL.createObjectURL(new Blob([JSON.stringify(file)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `sanket-recordings-${s.person}.json`;
    document.body.appendChild(a);
    a.click();
    a.parentNode.removeChild(a);
    later(() => URL.revokeObjectURL(url), 4000);
    note = `Saved sanket-recordings-${s.person}.json (${file.takes.length} takes).`;
    paint();
  }

  function clearAll() {
    const s = load();
    const n = countOf(s, s.person);
    if (!n) return;
    if (!window.confirm(`Clear the ${n} takes of ${s.person} from this device? Download them first if you still need them.`)) return;
    s.takes = s.takes.filter((t) => t.person !== s.person);
    writeStore(s);
    note = `Cleared ${s.person}.`;
    paint();
  }

  root.addEventListener('click', (e) => {
    const p = e.target.closest('[data-person]');
    if (p) {
      if (busy) return;
      const s = load();
      s.person = p.dataset.person;
      writeStore(s);
      note = '';
      paint();
      return;
    }
    const r = e.target.closest('[data-redo]');
    if (r) { takeNow(parseInt(r.dataset.redo, 10)); return; }
    const b = e.target.closest('[data-act]');
    if (!b || b.disabled) return;
    if (b.dataset.act === 'take') takeNow();
    else if (b.dataset.act === 'download') download();
    else if (b.dataset.act === 'clear') clearAll();
    else if (b.dataset.act === 'retry') begin();
  }, { signal: life.signal });

  if (sign) begin();
  else paintPicker();

  return () => {
    alive = false;
    stopTimers();
    life.abort();
    if (sign) {
      hands.stop(); // turns the camera off
      try { video.srcObject = null; } catch { /* already gone */ }
    }
  };
}
