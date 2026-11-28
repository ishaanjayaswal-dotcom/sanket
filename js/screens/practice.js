// Camera practice for one sign, #/practice/<signId>?next=<encoded address to go back to>.
// Targets: target-practice-*, -ok-*, -nohands-*. The clip sits small in the corner of the mirrored camera,
// the hand points are drawn on top, a 3-2-1 count, about 2 seconds of capture, then one of three bands.
// Under half the frames with hands is "I can't see your hands", never "Try again". A sign with no recorded
// examples is "not ready". The camera is turned off when the learner leaves (the mount cleanup).
// Nothing here sends video or points anywhere: the frames stay in this page.
import { focus, esc, ic, bands, check, emptyState } from '../ui/kit.js';
import * as hands from '../engine/landmarks.js';
import { configure, matchStill, matchMoving } from '../engine/match.js';

export const meta = { title: (ctx) => `Practise ${ctx.data.byId[ctx.params[0]]?.word || ''}`.trim(), tab: 'learn' };

export const COUNT_FROM = 3; // the 3-2-1
export const CAPTURE_MS = 2000; // about 2 s
export const CAPTURE_FRAMES = 30; // most frames kept from one capture

// ---------- shared with the record page ----------
let dataPromise = null;
/** The recorded examples and the limits: js/data/templates.json and thresholds.json ({} until S6 fills them). */
export function loadEngineData() {
  if (!dataPromise) {
    const get = (url) => fetch(url).then((r) => (r.ok ? r.json() : {})).catch(() => ({}));
    dataPromise = Promise.all([get('js/data/templates.json'), get('js/data/thresholds.json')])
      .then(([templates, thresholds]) => ({ templates: templates || {}, thresholds: thresholds || {} }));
  }
  return dataPromise;
}

/** Keep at most n frames, evenly spread (a slow phone gives fewer than n and keeps all of them). */
export function thin(frames, n = CAPTURE_FRAMES) {
  if (frames.length <= n) return frames.slice();
  const out = [];
  for (let i = 0; i < n; i++) out.push(frames[Math.round((i * (frames.length - 1)) / (n - 1))]);
  return out;
}

const BONES = [[0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 8], [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16], [13, 17], [17, 18], [18, 19], [19, 20], [0, 17]];
export const HAND_COLOUR = { live: '#FFFFFF', got: '#2FD27A', close: '#F2A61D', again: '#FF7A70' };

/** Draw hands on a canvas laid over a `object-fit: cover` video. Both are mirrored by CSS, so raw x is used. */
export function drawHands(canvas, video, list, colour = HAND_COLOUR.live) {
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  const g = canvas.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, w, h);
  const vw = video.videoWidth || 640;
  const vh = video.videoHeight || 480;
  const k = Math.max(w / vw, h / vh);
  const ox = (w - vw * k) / 2;
  const oy = (h - vh * k) / 2;
  const at = (p) => [ox + p[0] * vh * k, oy + p[1] * vh * k]; // x arrives in height units (landmarks.js scales it by width/height)
  for (const hand of list || []) {
    g.lineWidth = 4;
    g.lineCap = 'round';
    g.strokeStyle = colour;
    g.beginPath();
    for (const [a, b] of BONES) {
      const [x1, y1] = at(hand.points[a]);
      const [x2, y2] = at(hand.points[b]);
      g.moveTo(x1, y1);
      g.lineTo(x2, y2);
    }
    g.stroke();
    g.fillStyle = '#fff';
    for (const p of hand.points) {
      const [x, y] = at(p);
      g.beginPath();
      g.arc(x, y, 4.5, 0, Math.PI * 2);
      g.fill();
    }
  }
}

/** The words for a camera that would not open. code: camera-denied | camera-missing | camera-failed | model-failed */
export function cameraProblem(code) {
  if (code === 'camera-denied') {
    return { title: 'The camera is blocked', text: 'Allow the camera for this page in your browser (the lock or camera icon next to the address), then press Try again. No video is recorded, and nothing from your camera is sent anywhere.' };
  }
  if (code === 'camera-missing') {
    return { title: 'No camera found', text: 'This device has no camera we can use. You can still learn this sign from the clip.' };
  }
  if (code === 'model-failed') {
    return { title: 'The hand finder did not load', text: 'It needs the internet once to load. Check your connection and press Try again, or carry on without the camera.' };
  }
  return { title: 'The camera did not start', text: 'Another app may be using it. Close that app and press Try again, or carry on without the camera.' };
}

// ---------- this page ----------
const safeNext = (next, id) => (next && next.startsWith('#/') ? next : `#/sign/${id}`);

function pctFor(ctx, next) {
  const m = next.match(/^#\/lesson\/([^/?]+)\/(\d+)/);
  const lesson = m && ctx.data.lessonById[m[1]];
  if (!lesson) return 0;
  return Math.max(0, Math.min(100, ((parseInt(m[2], 10) - 1) / (2 * lesson.signs.length)) * 100));
}

const cont = (next, label = 'Continue lesson', cls = 'pri') => `<a class="btn ${cls}" href="${esc(next)}">${esc(label)}${ic('arrow')}</a>`;

export async function render(ctx) {
  const id = ctx.params[0];
  const sign = ctx.data.byId[id];
  const streak = ctx.progress.streakNow(ctx.today);
  if (!sign) {
    return focus({ pct: 0, streak, body: emptyState({ icon: 'hand', title: 'No sign here', text: 'This sign does not exist.', action: '<a class="btn pri" href="#/dictionary">Open the dictionary</a>' }), foot: '' });
  }
  const next = safeNext(ctx.query.get('next'), id);
  const pct = pctFor(ctx, next);
  const { templates, thresholds } = await loadEngineData();
  configure({ templates, thresholds, signs: ctx.data.signs });
  const ready = sign.check === 'camera' && Array.isArray(templates[id]) && templates[id].length > 0;
  if (!ready) {
    const watchOnly = (sign.plannedCheck || sign.check) !== 'camera';
    return focus({
      pct, close: next, streak,
      body: `<div class="center cam-ready" style="max-width:560px;margin:8px auto 0"><h1 class="sr" tabindex="-1">Camera practice for ${esc(sign.word)}</h1>${emptyState({
        icon: 'camera',
        title: watchOnly ? 'This sign is watch only' : 'Camera check for this sign is not ready yet',
        text: watchOnly ? `The camera does not check ${sign.word}. Copy it with the clip, then carry on.`
          : `We have not recorded examples of ${sign.word} yet, so the camera cannot say how close you are. Watch the clip and carry on.`,
      })}</div>`,
      foot: `<span class="muted small">Nothing is marked wrong.</span>${cont(next)}`,
    });
  }
  const cam = `<div class="cam tall pcam" data-cam>
      <video class="feed" muted playsinline aria-label="Your camera, mirrored"></video>
      <canvas class="hands" aria-hidden="true"></canvas>
      <div class="ctop"><span class="cpill" data-pill><span class="dot"></span><span data-pilltext>Starting the camera</span></span>
        <span class="cpill">${ic('shield', 'width:14px;height:14px')}Video stays on this device</span></div>
      <div class="pip"><video src="${esc(sign.clip)}" poster="${esc(sign.poster)}" muted playsinline loop autoplay aria-label="ISL clip of the sign ${esc(sign.word)}"></video></div>
      <div class="count" data-count aria-hidden="true"></div>
    </div>`;
  const body = `<div class="two"><div>${cam}</div><div><div class="label">Your turn</div><h1 class="word sm" tabindex="-1">${esc(sign.word)}</h1>
    <div class="pdesk" data-panel role="status" aria-live="polite"></div></div></div>`;
  return focus({ pct, close: next, streak, body, foot: '' });
}

export function mount(root, ctx) {
  const id = ctx.params[0];
  const sign = ctx.data.byId[id];
  const cam = root.querySelector('[data-cam]');
  if (!sign || !cam) return null;
  const next = safeNext(ctx.query.get('next'), id);
  const video = cam.querySelector('video.feed');
  const canvas = cam.querySelector('canvas.hands');
  const pill = cam.querySelector('[data-pill]');
  const pillText = cam.querySelector('[data-pilltext]');
  const count = cam.querySelector('[data-count]');
  const panel = root.querySelector('[data-panel]');
  const foot = root.querySelector('.ffoot .in');
  const clip = cam.querySelector('.pip video');
  const ffoot = root.querySelector('.ffoot');
  const life = new AbortController(); // aborted on leaving the page: drops the click listener

  let alive = true;
  let phase = 'starting'; // starting | ready | count | capture | result | problem
  let seenAt = 0;
  let frames = null;
  let colour = HAND_COLOUR.live;
  let timers = [];
  const later = (fn, ms) => { const t = setTimeout(() => { if (alive) fn(); }, ms); timers.push(t); return t; };
  const stopTimers = () => { timers.forEach((t) => clearTimeout(t)); timers = []; };

  const setPill = (text, live) => {
    pillText.textContent = text;
    pill.classList.toggle('off', !live);
  };
  const setFoot = (html, cls = '') => { foot.innerHTML = html; ffoot.className = `ffoot ${cls}`.trim(); };
  const setPanel = (html) => { panel.innerHTML = html; };
  const skipLink = (label) => `<a class="btn ghost" href="${esc(next)}">${esc(label)}</a>`;

  function toReady() {
    phase = 'ready';
    colour = HAND_COLOUR.live;
    count.textContent = '';
    cam.classList.toggle('counting', false);
    cam.classList.toggle('capturing', false);
    setPanel(`<div class="tip plain mt16"><h3>Watch the clip, then sign</h3><p>Press Start. You get a 3, 2, 1, then sign for about 2 seconds. Keep your hands in the picture.</p></div>
      <div class="steps3"><div>Hold your hands in front of your chest</div><div>Face a window or turn on a light</div><div>Stay in view until the 1 is gone</div></div>
      <p class="muted small mt8">The camera checks your hands only. Your face is part of the sign too, and it is not checked yet.</p>`);
    setFoot(`${skipLink("I can't use my camera now")}<button class="btn pri" data-act="start" type="button">Start${ic('play')}</button>`);
  }

  function showProblem(code) {
    phase = 'problem';
    const p = cameraProblem(code);
    cam.classList.toggle('off', true);
    setPill('Camera off', false);
    setPanel(`<div class="state error mt16" data-problem="${esc(code)}"><span class="k">${ic('camera')}</span><h2>${esc(p.title)}</h2><p class="muted">${esc(p.text)}</p></div>`);
    setFoot(`${skipLink('Learn without the camera')}<button class="btn pri" data-act="retry" type="button">${ic('replay')}Try again</button>`);
  }

  async function begin() {
    phase = 'starting';
    cam.classList.toggle('off', false);
    setPill('Starting the camera', false);
    setPanel('<div class="tip plain mt16"><h3>Starting the camera</h3><p>Allow the camera if your browser asks. The first time, the hand finder (about 10 MB) loads: a few seconds on Wi-Fi, up to a minute on a slow connection.</p></div>');
    setFoot(`${skipLink("I can't use my camera now")}<button class="btn pri" type="button" disabled>Start${ic('play')}</button>`);
    try {
      await hands.start(video, onFrame);
    } catch (err) {
      if (alive && !(err && err.code === 'cancelled')) showProblem(err && err.code ? err.code : 'camera-failed'); // cancelled: a newer start owns the screen now
      return;
    }
    if (!alive) return;
    cam.dataset.live = '1';
    setPill('Camera on', true);
    toReady();
  }

  function onFrame(list) {
    if (list.length) seenAt = performance.now();
    if (phase === 'ready' || phase === 'starting') {
      const live = performance.now() - seenAt < 700;
      setPill(live ? 'Hand seen' : 'No hands yet', live);
    }
    if (phase !== 'problem') drawHands(canvas, video, list, colour);
    if (phase === 'capture' && frames) frames.push(list);
  }

  function startCount() {
    phase = 'count';
    colour = HAND_COLOUR.live;
    cam.classList.toggle('counting', true);
    setPanel('<div class="tip plain mt16"><h3>Get ready</h3><p>Hands up. Sign when the count ends.</p></div>');
    setFoot(`${skipLink("I can't use my camera now")}<button class="btn pri" type="button" disabled>Get ready</button>`);
    let n = COUNT_FROM;
    const tick = () => {
      if (n === 0) { startCapture(); return; }
      count.textContent = String(n);
      n -= 1;
      later(tick, 1000);
    };
    tick();
  }

  function startCapture() {
    phase = 'capture';
    frames = [];
    count.textContent = '';
    cam.classList.toggle('counting', false);
    cam.classList.toggle('capturing', true);
    setPill('Sign now', true);
    setPanel('<div class="tip plain mt16"><h3>Sign now</h3><p>Keep going. This takes 2 seconds.</p></div><div class="capbar" aria-hidden="true"><i></i></div>');
    setFoot(`<span class="muted small">Recording on this device only.</span><button class="btn pri" type="button" disabled>Sign now</button>`);
    later(finish, CAPTURE_MS);
  }

  function finish() {
    const got = thin(frames || []);
    frames = null;
    cam.classList.toggle('capturing', false);
    const result = (sign.moving ? matchMoving : matchStill)(got, id);
    phase = 'result';
    window.__lastPractice = { frames: got.length, result }; // read by the journey tests
    if (result.state === 'cannot-see') return showCannotSee();
    if (result.state === 'not-ready') return showNotReady();
    return showBand(result);
  }

  function showCannotSee() {
    setPill('No hands yet', false);
    setPanel(`<div class="tip plain mt16" data-result="cannot-see"><h3>I can't see your hands</h3><p>This is not a wrong answer. Let's fix the picture first.</p></div>
      <div class="steps3"><div>Move back until your shoulders are in the frame</div><div>Face a window or turn on a light</div><div>Hold your hands in front of your chest</div></div>`);
    setFoot(`${skipLink('Learn without the camera')}<button class="btn pri" data-act="again" type="button">${ic('replay')}Try again</button>`);
  }

  function showNotReady() {
    setPanel(`<div class="tip plain mt16" data-result="not-ready"><h3>Camera check for this sign is not ready yet</h3><p>We have no recorded examples of ${esc(sign.word)}. Nothing is marked wrong.</p></div>`);
    setFoot(`<span class="muted small">Nothing is marked wrong.</span>${cont(next)}`);
  }

  function showBand(r) {
    const band = r.band;
    ctx.progress.setResult(id, band);
    colour = HAND_COLOUR[band];
    setPill(band === 'got' ? 'Got it' : band === 'close' ? 'Close' : 'Try again', band !== 'again');
    const word = esc(sign.word);
    const tipBox = band === 'got'
      ? `<div class="tip good mt16" data-result="got"><h3>Got it. That is ${word}.</h3><p>Your hand shape and movement matched.</p></div>`
      : band === 'close'
        ? `<div class="tip mt16" data-result="close"><h3>Close.</h3><p>${esc(r.tip || 'Look at the clip again and match the hand shape.')}</p></div>`
        : `<div class="tip bad mt16" data-result="again"><h3>Not yet.</h3><p>Watch the clip once more. Copy the hand shape first, then the movement.</p></div>`;
    const checks = check(true, 'Hand in view')
      + check(band === 'got', sign.moving ? 'Hand shape and movement' : 'Hand shape', band === 'got' ? '' : band === 'close' ? 'nearly there' : 'not yet');
    setPanel(`<div class="mt16">${bands(band)}</div>${tipBox}<div class="mt12">${checks}</div>
      <p class="muted small mt8">The camera checks your hands only. Your face is part of the sign too, and it is not checked yet.</p>`);
    if (band === 'got') {
      setFoot(`<b class="foot-msg" style="color:var(--good-ink);font-family:var(--head);font-size:18px">${ic('check', 'vertical-align:-4px;margin-right:6px')}Saved: ${word}, Got it</b>${cont(next, 'Continue', 'good')}`, 'good');
    } else {
      setFoot(`${skipLink('Continue for now')}<span class="grow"></span><button class="btn quiet" data-act="watch" type="button">${ic('replay')}Watch the sign again</button><button class="btn pri" data-act="again" type="button">${ic('replay')}Try again</button>`);
    }
  }

  root.addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]');
    if (!b || b.disabled) return;
    const act = b.dataset.act;
    if (act === 'start' || act === 'again') {
      stopTimers();
      if (act === 'again') toReady();
      startCount();
    } else if (act === 'retry') {
      begin();
    } else if (act === 'watch') {
      try { clip.currentTime = 0; clip.play(); } catch { /* the clip is a nicety */ }
    }
  }, { signal: life.signal });
  begin();

  return () => {
    alive = false;
    stopTimers();
    life.abort();
    hands.stop(); // turns the camera off
    try { video.srcObject = null; } catch { /* already gone */ }
  };
}
