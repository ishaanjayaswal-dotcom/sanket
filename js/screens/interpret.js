// Interpret (#/interpret): they sign, it reads. Camera, hand points, recognise() over the camera signs.
// A helper, not an interpreter. Exports the reader so face to face can reuse it. Target: target-interpret-*.
// The camera frames stay on this device: only hand points go to the matcher, nothing is uploaded or stored.
import { shell, esc, ic, emptyState } from '../ui/kit.js';
import { normalise } from '../engine/normalise.js';
import { speak, speakSupported } from '../engine/speech.js';
import * as landmarks from '../engine/landmarks.js';
import { readWindow, pendingExpired } from '../engine/reader.js';
import { direction } from './speak.js';

export const meta = { title: 'Interpret', tab: 'interpret' };

const BONES = [[0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 8], [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16], [13, 17], [17, 18], [18, 19], [19, 20], [0, 17]];
const EVERY = 500; // ms between reads
const COOLDOWN = 1500; // ms after a word is accepted

async function loadJSON(urls) {
  for (const u of urls) {
    try {
      const r = await fetch(u);
      if (!r.ok) continue;
      const j = await r.json();
      if (j && typeof j === 'object') return j;
    } catch { /* try the next place */ }
  }
  return {};
}

/** The recorded examples and limits. Missing or unreadable files count as empty. */
export async function loadReaderData(ctx) {
  const [templates, thresholds] = await Promise.all([
    loadJSON(['js/data/templates.json']), loadJSON(['js/data/thresholds.json', 'eval/thresholds.json']),
  ]);
  const readable = ctx.data.cameraSigns.filter((s) => Array.isArray(templates[s.id]) && templates[s.id].some((r) => r && r.frames && r.frames.length));
  return { templates, thresholds, readable };
}

/**
 * The camera reader. o: { video, canvas, signs, templates, thresholds, onChange(state) }.
 * state: { phase: 'idle'|'starting'|'running'|'off'|'error', error, facing, ready, hands (null|bool), unknown, words[], pending }.
 */
export function createReader({ video, canvas, signs, templates, thresholds, onChange }) {
  const rctx = { templates, thresholds, signs };
  const ready = signs.some((s) => s.camera !== false && Array.isArray(templates[s.id]) && templates[s.id].length);
  const state = { phase: 'idle', error: null, facing: 'user', ready, hands: null, unknown: false, words: [], pending: null };
  let stream = null;
  let buf = [];
  let timer = null;
  let cooldownUntil = 0;
  let lastWord = null; // {id, needGone}
  let alive = true;
  let token = 0;
  let pendingAt = null; // when the camera last saw the pose behind state.pending (see engine/reader.js)

  const emit = () => { if (alive && onChange) onChange(state); };

  function paint(hands) {
    if (!canvas) return;
    const W = canvas.clientWidth; const H = canvas.clientHeight;
    if (!W || !H) return;
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    const g = canvas.getContext('2d');
    g.clearRect(0, 0, W, H);
    const vw = video.videoWidth || 640; const vh = video.videoHeight || 480;
    const s = Math.max(W / vw, H / vh);
    const ox = (W - vw * s) / 2; const oy = (H - vh * s) / 2;
    const mirror = state.facing === 'user';
    const at = (p) => [mirror ? W - (ox + p[0] * vh * s) : ox + p[0] * vh * s, oy + p[1] * vh * s]; // x is in height units (landmarks.js)
    g.lineWidth = 3; g.lineCap = 'round';
    for (const h of hands) {
      const pts = h.points.map(at);
      g.strokeStyle = '#5BD0DC';
      for (const [a, b] of BONES) { g.beginPath(); g.moveTo(pts[a][0], pts[a][1]); g.lineTo(pts[b][0], pts[b][1]); g.stroke(); }
      g.fillStyle = '#fff';
      for (const p of pts) { g.beginPath(); g.arc(p[0], p[1], 4, 0, Math.PI * 2); g.fill(); }
    }
  }

  function accept(id) {
    state.words.push(id);
    state.pending = null; pendingAt = null; state.unknown = false;
    lastWord = { id, needGone: true };
    buf = [];
    cooldownUntil = performance.now() + COOLDOWN;
  }

  function read() {
    const now = performance.now();
    if (state.pending && pendingExpired(pendingAt, now)) { state.pending = null; pendingAt = null; emit(); }
    if (state.phase !== 'running' || now < cooldownUntil) return;
    const d = readWindow(buf, { ctx: rctx, ready: state.ready, lastWord });
    if (!d) return;
    state.hands = d.hands;
    if (d.notReady) state.ready = false;
    if (d.accept) accept(d.accept);
    else { state.pending = d.pending; pendingAt = d.pending ? now : null; state.unknown = d.unknown; }
    emit();
  }

  function onFrame(hands) {
    buf.push(normalise(hands));
    if (buf.length > 60) buf.shift();
    paint(hands);
  }

  // drop(s): stop one stream, and take it off the video only while the video still shows it. A start that was
  // replaced drops only its own stream, so it can never switch off or blank the one that replaced it.
  const dropped = new WeakSet();
  function drop(s) {
    if (!s) return;
    if (!dropped.has(s)) { dropped.add(s); for (const t of s.getTracks()) t.stop(); }
    if (stream === s) stream = null;
    if (video && video.srcObject === s) video.srcObject = null;
  }

  async function open() {
    const mine = ++token;
    const current = () => alive && mine === token;
    drop(stream); // an earlier start that is still open ends here
    let mineStream = null;
    state.phase = 'starting'; state.error = null; state.hands = null; emit();
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { const e = new Error('no camera api'); e.code = 'camera-missing'; throw e; }
      try {
        mineStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: state.facing, width: { ideal: 640 }, height: { ideal: 480 } }, audio: false });
      } catch (err) {
        const e = new Error('camera');
        const n = err && err.name;
        e.code = n === 'NotAllowedError' || n === 'SecurityError' ? 'camera-denied' : n === 'NotFoundError' || n === 'OverconstrainedError' ? 'camera-missing' : 'camera-failed';
        throw e;
      }
      if (!current()) { drop(mineStream); return; } // stale: stop its own tracks, leave the newer stream and the video alone
      stream = mineStream;
      video.srcObject = mineStream; video.muted = true; video.playsInline = true;
      try { await video.play(); } catch { /* autoplay is allowed for a muted camera */ }
      if (!current()) { drop(mineStream); return; }
      await landmarks.start(video, onFrame);
      if (!current()) { drop(mineStream); return; } // whoever replaced this start already stopped the hand finder
      state.phase = 'running'; emit();
    } catch (err) {
      if (!current()) { drop(mineStream); return; } // a cancelled hand-finder start lands here; the owner cleans up its own
      landmarks.stop(); drop(mineStream);
      state.phase = 'error'; state.error = (err && err.code) || 'camera-failed'; emit();
    }
  }

  function stopCamera(phase = 'off') {
    token += 1;
    landmarks.stop(); drop(stream);
    if (video) video.srcObject = null;
    buf = [];
    if (canvas) canvas.getContext('2d').clearRect(0, 0, canvas.width, canvas.height);
    // a guess about a pose the camera no longer sees must not stay clickable
    state.phase = phase; state.hands = null; state.pending = null; pendingAt = null; state.unknown = false;
  }

  timer = setInterval(read, EVERY);

  return {
    state,
    start: open,
    stop() { stopCamera('off'); emit(); },
    async flip() { state.facing = state.facing === 'user' ? 'environment' : 'user'; stopCamera('starting'); await open(); },
    choose(id) {
      const offered = state.pending; // a tap on a button that is already gone (hands lost, a new pose) does nothing
      if (!offered) return;
      if (id) { if (offered.includes(id)) accept(id); } else { state.pending = null; pendingAt = null; buf = []; cooldownUntil = performance.now() + 800; }
      emit();
    },
    clear() { state.words = []; state.pending = null; pendingAt = null; state.unknown = false; lastWord = null; emit(); },
    dispose() { alive = false; clearInterval(timer); stopCamera('off'); },
  };
}

// ---------- shared pieces of the screen ----------

/** The camera box: video, hand points, status pills and the state overlay. */
export const camView = (cls = '', short = false) => `<div class="cam ${cls}" data-cam${short ? ' data-short' : ''}><video class="camvideo" playsinline muted aria-label="Your camera"></video><canvas class="camhands" aria-hidden="true"></canvas>
  <div class="ctop"><span class="cpill" data-campill><span class="dot"></span>${short ? 'Starting' : 'Starting the camera'}</span><span class="cpill" title="Video stays on this device">${ic('shield', 'width:14px;height:14px')}${short ? '<span class="sr">Video stays on this device</span>On device' : 'Video stays on this device'}</span></div>
  <div class="camstate" data-camstate hidden></div></div>`;

const ERRORS = {
  'camera-denied': ['The camera is blocked', 'Sanket needs the camera to read signs. Nothing is recorded or sent. Allow the camera for this page in your browser, then try again.'],
  'camera-missing': ['No camera found', 'Sanket could not find a camera on this device. You can still type or speak to see signs.'],
  'model-failed': ['The hand finder did not load', 'It needs the internet the first time. Check your connection, then try again.'],
  'camera-failed': ['The camera did not start', 'Another app may be using it. Close that app, then try again.'],
};

/** Update the pill and the overlay of a camView from the reader's state. */
export function paintCam(cam, s) {
  const pill = cam.querySelector('[data-campill]');
  const ov = cam.querySelector('[data-camstate]');
  const short = cam.hasAttribute('data-short');
  const label = s.phase === 'running' ? (short ? 'Reading' : 'Reading signs') : s.phase === 'starting' ? (short ? 'Starting' : 'Starting the camera') : (short ? 'Off' : 'Camera off');
  pill.innerHTML = `<span class="dot"${s.phase === 'running' ? '' : ' style="background:#9aa3a8"'}></span>${label}`;
  if (s.phase === 'error' || s.phase === 'off') {
    const [title, text] = s.phase === 'error' ? ERRORS[s.error] || ERRORS['camera-failed'] : ['The camera is off', 'Tap the big button to start reading signs again.'];
    ov.hidden = false;
    ov.innerHTML = `<div><span class="k">${ic(s.phase === 'error' ? 'alert' : 'camera')}</span><h2>${esc(title)}</h2><p>${esc(text)}</p>
      <div class="row" style="justify-content:center;flex-wrap:wrap"><button class="btn pri sm" data-cam-start>${ic('camera')}${s.phase === 'error' ? 'Try again' : 'Start the camera'}</button><a class="btn quiet sm" href="#/speak">${ic('mic')}Speak to sign instead</a></div></div>`;
  } else { ov.hidden = true; ov.innerHTML = ''; }
}

/** The words the reader has so far, big, with the latest highlighted. */
export const wordsLine = (s, byId) => s.words.map((id, i) => {
  const w = byId[id] ? byId[id].word : id;
  return i === s.words.length - 1 ? `<span class="now">${esc(w)}</span>` : esc(w);
}).join(' · ');

/**
 * What the card says. o: { byId, compact? }. Returns HTML (no wrapper).
 * States: not ready (no examples), nothing yet, a word (a sure Got it, or a tapped guess), a guess (Was it A or B? / Was it A?),
 * I can't see your hands, I don't know.
 */
export function readerBody(s, o) {
  const { byId } = o;
  const name = (id) => (byId[id] ? byId[id].word : id);
  const speakable = speakSupported();
  if (!s.ready && o.compact) {
    return `<p class="caption mt8" data-state="not-ready">Not ready to read signs yet</p>
      <p class="muted mt8">No recorded examples to compare with, so it will not guess. You can still type or say a reply below.</p>${hands(s)}`;
  }
  if (!s.ready) {
    return `<p class="caption mt8" data-state="not-ready">Not ready to read signs yet</p>
      <p class="muted mt8">Sanket has no recorded examples of signs to compare with, so it cannot read signs on camera yet. It will not guess.</p>
      <div class="row mt16"><a class="btn pri sm" href="#/speak">${ic('mic')}Speak to sign instead</a></div>${hands(s)}`;
  }
  let main;
  if (s.pending && s.pending.length) {
    // a guess is never a word until it is tapped (engine/reader.js decideRead): one sign asks "Was it A?", two ask "A or B?"
    const [a, b] = s.pending;
    const ask = b ? `Was it ${esc(name(a))} or ${esc(name(b))}?` : `Was it ${esc(name(a))}?`;
    const picks = b ? `<button class="chip" data-pick="${esc(a)}">${esc(name(a))}</button><button class="chip" data-pick="${esc(b)}">${esc(name(b))}</button><button class="chip" data-pick="">Neither, sign it again</button>`
      : `<button class="chip" data-pick="${esc(a)}">Yes, ${esc(name(a))}</button><button class="chip" data-pick="">No, sign it again</button>`;
    main = `<p class="caption mt8" data-state="unsure">${s.words.length ? `${wordsLine(s, byId)} · ` : ''}<span class="q">?</span></p>
      <p class="mt16" style="font-weight:600">I'm not sure about the last sign. ${ask}</p>
      <div class="chips mt12">${picks}</div>`;
  } else if (s.words.length) {
    main = `<p class="caption mt8" data-state="word" data-word="${esc(s.words[s.words.length - 1])}">${wordsLine(s, byId)}</p>
      <div class="row mt16">${speakable ? `<button class="btn pri sm" data-speak-it>${ic('volume')}Speak it</button>` : ''}<button class="btn quiet sm" data-clear>Clear</button></div>
      ${speakable ? '' : '<p class="muted small mt8">This browser cannot read words aloud.</p>'}`;
  } else {
    main = `<p class="caption mt8" data-state="waiting" style="color:var(--ink3)">${s.phase === 'running' ? 'Waiting for a sign' : 'Camera not running'}</p>
      <p class="muted mt8">Hold your hands in front of the camera and sign one word at a time.</p>`;
  }
  return main + hands(s);
}

function hands(s) {
  if (s.phase !== 'running') return '';
  if (s.hands === false) return `<p class="notice mt16" role="status" data-status="no-hands">${ic('hand', 'width:18px;height:18px;vertical-align:-4px;margin-right:6px')}I can't see your hands. Hold them in front of the camera with light on them.</p>`;
  if (s.unknown) return `<p class="notice mt16" role="status" data-status="unknown">I don't know this sign yet. Sanket only reads the signs listed below.</p>`;
  return '<p class="sr" role="status" data-status="ok">Reading</p>';
}

/** Wire the buttons any reader card or camera shows. Returns a remover. */
export function wireReader(root, reader, byId) {
  const onClick = (e) => {
    const t = e.target;
    const pick = t.closest('[data-pick]');
    if (pick) { reader.choose(pick.dataset.pick); return; }
    if (t.closest('[data-clear]')) { reader.clear(); return; }
    if (t.closest('[data-speak-it]')) {
      const text = reader.state.words.map((id) => (byId[id] ? byId[id].word : id).toLowerCase()).join(' ');
      speak(text, { lang: 'en-IN' });
      return;
    }
    if (t.closest('[data-cam-start]')) { reader.start(); return; }
    if (t.closest('[data-cam-toggle]')) { if (reader.state.phase === 'running' || reader.state.phase === 'starting') reader.stop(); else reader.start(); return; }
    if (t.closest('[data-flip]')) reader.flip();
  };
  root.addEventListener('click', onClick);
  return () => root.removeEventListener('click', onClick);
}

export async function render(ctx) {
  const { readable } = await loadReaderData(ctx);
  const n = readable.length;
  const body = `${direction(1)}
  <div class="icols mt20"><div>${camView('tall')}
    <div class="ctl mt16"><button class="sidebtn" data-flip><span class="c">${ic('flip')}</span>Flip</button><button class="big" data-cam-toggle id="cam-big" aria-label="Stop reading"><i></i></button><button class="sidebtn" data-go="#/speak"><span class="c">${ic('keyboard')}</span>Type</button></div></div>
  <div class="grid"><section class="card" id="reader-card" aria-live="polite"><div class="label">They signed</div><div id="reader-body"></div></section>
    <section class="card"><div class="label">${n ? `It can read ${n} ${n === 1 ? 'sign' : 'signs'} so far` : 'It cannot read any signs yet'}</div>
      ${n ? `<div class="chips mt12">${readable.map((s) => `<span class="tag">${esc(s.word)}</span>`).join('')}</div>` : emptyState({ icon: 'hand', title: 'No examples recorded yet', text: 'Reading needs recorded examples of each sign. Until then, speak or type to see signs.' })}
      <p class="muted small mt12">${ic('info', 'width:16px;height:16px;vertical-align:-3px;margin-right:4px')}A helper, not an interpreter. For anything important, ask a human interpreter.</p></section></div></div>`;
  return shell(ctx, { tab: 'interpret', title: 'Interpret', body });
}

export function mount(root, ctx) {
  const cam = root.querySelector('[data-cam]');
  const card = root.querySelector('#reader-body');
  const big = root.querySelector('#cam-big');
  let data = null;
  let reader = null;
  let off = null;
  let dead = false;
  const paintAll = (s) => {
    card.innerHTML = readerBody(s, { byId: ctx.data.byId });
    paintCam(cam, s);
    const on = s.phase === 'running' || s.phase === 'starting';
    big.setAttribute('aria-label', on ? 'Stop reading' : 'Start reading');
    big.innerHTML = on ? '<i></i>' : ic('camera', 'width:28px;height:28px');
  };
  loadReaderData(ctx).then((d) => {
    if (dead) return;
    data = d;
    reader = createReader({ video: cam.querySelector('video'), canvas: cam.querySelector('canvas'), signs: ctx.data.signs, templates: data.templates, thresholds: data.thresholds, onChange: paintAll });
    off = wireReader(root, reader, ctx.data.byId);
    paintAll(reader.state);
    reader.start();
  });
  const onSeg = (e) => { const g = e.target.closest('[data-go]'); if (g) ctx.go(g.dataset.go); };
  root.addEventListener('click', onSeg);
  return () => {
    dead = true;
    root.removeEventListener('click', onSeg);
    if (off) off();
    if (reader) reader.dispose();
    try { window.speechSynthesis && window.speechSynthesis.cancel(); } catch { /* nothing speaking */ }
  };
}
