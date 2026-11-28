// Camera lifecycle: who owns a camera stream, and when a guess may be clicked.
// Reproduces audit A2, A3 and A7 with a fake getUserMedia (answered by hand, so the order is under test control),
// fake MediaStreams that count track.stop() calls, and a stub hand finder. `node --test tests/camera-lifecycle.test.mjs`
// The order of the tests matters for the first four: the hand finder is cached after its first successful load.
import test, { mock, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as landmarks from '../js/engine/landmarks.js';
import { createReader } from '../js/screens/interpret.js';
import { normalise, vecToPoints } from '../js/engine/normalise.js';
import { decideRead, pendingExpired, PENDING_MS } from '../js/engine/reader.js';

const fx = JSON.parse(readFileSync(new URL('./fixtures/points.json', import.meta.url)));

// ---------- fakes ----------
const STUB_BUNDLE = `
export const FilesetResolver = { forVisionTasks: async () => ({}) };
export const HandLandmarker = { createFromOptions: async () => {
  const h = globalThis.__hl;
  if (h.gate) await h.gate;
  if (h.fail) throw new Error('model refused');
  return { detectForVideo: () => globalThis.__hl.result() };
} };`;
const GOOD_BUNDLE = 'data:text/javascript,' + encodeURIComponent(STUB_BUNDLE);
const MISSING_BUNDLE = 'file:///does-not-exist/vision_bundle.mjs';

function deferred() {
  const d = {};
  d.promise = new Promise((res, rej) => { d.resolve = res; d.reject = rej; });
  return d;
}

let streamNo = 0;
function fakeStream() {
  const tracks = [{ stops: 0, stop() { this.stops++; } }];
  return { n: ++streamNo, tracks, getTracks: () => tracks };
}
const stops = (s) => s.tracks.reduce((n, t) => n + t.stops, 0);

/** A camera whose permission prompt the test answers by hand. requests[i].resolve(stream) / .reject(err). */
function installCamera() {
  const requests = [];
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: { mediaDevices: { getUserMedia: () => { const d = deferred(); requests.push(d); return d.promise; } } },
  });
  return requests;
}
const grant = (req) => { const s = fakeStream(); req.resolve(s); return s; };
const tick = () => new Promise((r) => setImmediate(r));

function fakeVideo() {
  const v = {
    srcObject: null, muted: false, playsInline: false, readyState: 2, currentTime: 0, videoWidth: 640, videoHeight: 480,
    cb: null, plays: 0,
    play() { v.plays++; return Promise.resolve(); },
    requestVideoFrameCallback(cb) { v.cb = cb; return 1; },
    cancelVideoFrameCallback() { v.cb = null; },
    /** one camera frame: the loop calls the hand finder once */
    pump() { const cb = v.cb; v.cb = null; v.currentTime += 0.03; if (cb) cb(); return !!cb; },
  };
  return v;
}

const noHands = () => ({ landmarks: [], handedness: [] });
const oneHand = (pts) => ({ landmarks: [pts.map(([x, y, z]) => ({ x, y, z }))], handedness: [[{ categoryName: 'Right', score: 0.95 }]] });
function detector(over = {}) { globalThis.__hl = { gate: null, fail: false, result: noHands, ...over }; return globalThis.__hl; }

// ---------- A2: the engine ----------
test('A2: a blocked detector import after the camera is allowed turns the camera off again', async () => {
  const requests = installCamera();
  detector();
  landmarks.config.bundleUrl = MISSING_BUNDLE;
  const v = fakeVideo();
  const started = landmarks.start(v, () => {});
  const s = grant(requests[0]);
  await assert.rejects(started, (e) => e.code === 'model-failed');
  assert.ok(stops(s) >= 1, `the camera stream must be stopped, track.stop calls: ${stops(s)}`);
  assert.equal(v.srcObject, null, 'the video must not keep the dead stream');
});

test('A2: a hand finder that refuses to start turns the camera off again', async () => {
  const requests = installCamera();
  detector({ fail: true });
  landmarks.config.bundleUrl = GOOD_BUNDLE;
  const v = fakeVideo();
  const started = landmarks.start(v, () => {});
  const s = grant(requests[0]);
  await assert.rejects(started, (e) => e.code === 'model-failed');
  assert.ok(stops(s) >= 1, `track.stop calls: ${stops(s)}`);
  assert.equal(v.srcObject, null);
});

test('A2: leaving while the hand finder loads does not start a loop behind the learner', async () => {
  const requests = installCamera();
  const gate = deferred();
  detector({ gate: gate.promise });
  landmarks.config.bundleUrl = GOOD_BUNDLE;
  const v = fakeVideo();
  const started = landmarks.start(v, () => {});
  const s = grant(requests[0]);
  await tick(); await tick();
  landmarks.stop();
  gate.resolve();
  await started.catch(() => {});
  await tick();
  assert.equal(stops(s), 1, `track.stop calls: ${stops(s)}`);
  assert.equal(v.cb, null, 'no frame loop may run after stop');
  assert.equal(v.srcObject, null);
});

test('A2: leaving while the permission prompt is open, then allowing it, never leaves a live camera', async () => {
  const requests = installCamera();
  detector();
  landmarks.config.bundleUrl = GOOD_BUNDLE;
  const v = fakeVideo();
  const started = landmarks.start(v, () => {});
  landmarks.stop(); // the learner left the screen
  const s = grant(requests[0]); // ...then pressed Allow
  await started.catch(() => {});
  await tick();
  assert.equal(stops(s), 1, `the late stream must be stopped once, track.stop calls: ${stops(s)}`);
  assert.equal(v.srcObject, null, 'the departed video must not get the stream');
  assert.equal(v.cb, null, 'no frame loop may run after stop');
});

test('A2: two overlapping starts: the older stream is stopped, the newer one stays, stop() is idempotent', async () => {
  const requests = installCamera();
  detector();
  landmarks.config.bundleUrl = GOOD_BUNDLE;
  await landmarks.ready();
  const v = fakeVideo();
  const first = landmarks.start(v, () => {});
  const second = landmarks.start(v, () => {});
  const sB = grant(requests[1]); // the newer answer arrives first
  await second;
  const sA = grant(requests[0]); // the older one arrives last
  await first.catch(() => {});
  await tick();
  assert.equal(stops(sA), 1, `the stale stream must be stopped, track.stop calls: ${stops(sA)}`);
  assert.equal(stops(sB), 0, 'the live stream must stay open');
  assert.equal(v.srcObject, sB, 'the video shows the newer stream');
  landmarks.stop();
  landmarks.stop();
  assert.equal(stops(sB), 1, `stop() twice stops the live stream once, track.stop calls: ${stops(sB)}`);
  assert.equal(stops(sA), 1);
  assert.equal(v.srcObject, null);
});

// ---------- A3: the reader (Interpret) ----------
const readers = [];
afterEach(() => { for (const r of readers.splice(0)) r.dispose(); mock.timers.reset(); landmarks.stop(); });
function readerOn(v, extra = {}) {
  const r = createReader({ video: v, canvas: null, signs: [], templates: {}, thresholds: {}, onChange: () => {}, ...extra });
  readers.push(r);
  return r;
}

test('A3: Flip while the first camera request is pending leaves no live track', async () => {
  const requests = installCamera();
  detector();
  landmarks.config.bundleUrl = GOOD_BUNDLE;
  await landmarks.ready();
  const v = fakeVideo();
  const r = readerOn(v);
  const a = r.start(); // request 0, front camera
  const b = r.flip(); // request 1, the other camera
  const s2 = grant(requests[1]); // the second answers first
  await b;
  const s1 = grant(requests[0]); // the stale first answers last
  await a;
  await tick();
  assert.equal(stops(s1), 1, `the stale stream must be stopped, track.stop calls: ${stops(s1)}`);
  assert.equal(stops(s2), 0, 'the live stream must stay open');
  assert.equal(v.srcObject, s2, 'the video still shows the newer stream');
  assert.equal(r.state.phase, 'running');
  r.stop();
  assert.equal(stops(s2), 1, `leaving stops the live stream, track.stop calls: ${stops(s2)}`);
  assert.equal(v.srcObject, null);
  r.dispose();
});

test('A3: Stop while the first camera request is pending, then allow: the late stream is stopped', async () => {
  const requests = installCamera();
  detector();
  const v = fakeVideo();
  const r = readerOn(v);
  const a = r.start();
  r.stop();
  const s = grant(requests[0]);
  await a;
  await tick();
  assert.equal(stops(s), 1, `track.stop calls: ${stops(s)}`);
  assert.equal(r.state.phase, 'off');
  r.dispose();
});

// ---------- A7: the reader's guess ----------
const H = fx.hands;
const rec = (pts) => [0, 1].map((i) => ({ person: `p${i}`, frames: [vecToPoints(normalise([{ label: 'Right', points: pts }]))] }));
// two signs recorded with the same hand shape: a flat hand can only ever be "water or food", never sure
const AMBIGUOUS = { templates: { water: rec(H.flat), food: rec(H.flat) }, signs: [{ id: 'water', word: 'Water' }, { id: 'food', word: 'Food' }], thresholds: {} };

async function aReaderWithGuess() {
  const requests = installCamera();
  const hl = detector({ result: () => oneHand(H.flat) });
  landmarks.config.bundleUrl = GOOD_BUNDLE;
  mock.timers.enable({ apis: ['setInterval'] });
  const v = fakeVideo();
  const r = readerOn(v, AMBIGUOUS);
  const started = r.start();
  grant(requests[0]);
  await started;
  const frames = (n) => { for (let i = 0; i < n; i++) v.pump(); };
  frames(12);
  mock.timers.tick(500);
  assert.deepEqual([...(r.state.pending || [])].sort(), ['food', 'water'], 'setup: a flat hand is a two-way guess');
  return { r, v, hl, frames, requests };
}

test('A7: after the hands are lost the old A/B guess is cleared', async () => {
  const { r, hl, frames } = await aReaderWithGuess();
  hl.result = noHands;
  frames(30);
  mock.timers.tick(500);
  assert.equal(r.state.hands, false);
  assert.equal(r.state.pending, null, 'no clickable guess while the reader says it cannot see hands');
});

test('A7: a rejected new capture (a sign it does not know) clears the old guess', async () => {
  const { r, hl, frames } = await aReaderWithGuess();
  hl.result = () => oneHand(H.fist);
  frames(30);
  mock.timers.tick(500);
  assert.equal(r.state.unknown, true, 'setup: the fist is not any known sign');
  assert.equal(r.state.pending, null, 'the guess about the old pose must not stay clickable');
});

test('A7: stop clears the guess', async () => {
  const { r } = await aReaderWithGuess();
  r.stop();
  assert.equal(r.state.pending, null, 'stop clears the guess');
});

test('A7: flip clears the guess', async () => {
  const { r, requests } = await aReaderWithGuess();
  const flipped = r.flip();
  assert.equal(r.state.pending, null, 'flip clears the guess');
  grant(requests[1]);
  await flipped;
  assert.equal(r.state.pending, null);
});

test('A7: a pick that is no longer offered does nothing', async () => {
  const { r, hl, frames } = await aReaderWithGuess();
  hl.result = noHands;
  frames(30);
  mock.timers.tick(500);
  r.choose('food'); // a late tap on a button that is gone
  assert.deepEqual(r.state.words, [], 'a stale pick adds no word');
});

test('A7: a live guess can still be answered', async () => {
  const { r } = await aReaderWithGuess();
  r.choose('water');
  assert.deepEqual(r.state.words, ['water']);
  assert.equal(r.state.pending, null);
});

// ---------- A7: the reader's decision as plain functions ----------
const pair = { state: 'ok', sure: false, best: { signId: 'water', band: 'got' }, second: { signId: 'food', band: 'got' } };

test('A7 decideRead: only a read that finds a close pair offers a guess', () => {
  const base = { ready: true, lastWord: null };
  assert.deepEqual(decideRead({ ...base, lost: false, result: pair }).pending, ['water', 'food']);
  const lost = decideRead({ ...base, lost: true, result: pair });
  assert.equal(lost.pending, null, 'hands lost: no guess');
  assert.equal(lost.hands, false);
  const unknown = decideRead({ ...base, lost: false, result: { ...pair, best: { signId: 'water', band: 'again' } } });
  assert.equal(unknown.pending, null, 'a sign it does not know: no guess');
  assert.equal(unknown.unknown, true);
  const sure = decideRead({ ...base, lost: false, result: { ...pair, sure: true } });
  assert.equal(sure.accept, 'water');
  assert.equal(sure.pending, null);
});

test('A7 decideRead: a repeated word is not added again, and it also leaves no old guess behind', () => {
  const d = decideRead({ ready: true, lost: false, result: { ...pair, sure: true }, lastWord: { id: 'water', needGone: true } });
  assert.equal(d.accept, null);
  assert.equal(d.pending, null);
});

test('A7 decideRead: not ready is reported and offers nothing', () => {
  assert.equal(decideRead({ ready: true, lost: false, result: { state: 'not-ready', best: null, second: null }, lastWord: null }).notReady, true);
  assert.equal(decideRead({ ready: false, lost: false, result: pair, lastWord: null }).pending, null);
});

test('A7: an unrefreshed guess runs out after PENDING_MS', () => {
  assert.equal(pendingExpired(null, 99999), false, 'no guess, nothing to expire');
  assert.equal(pendingExpired(1000, 1000 + PENDING_MS), false);
  assert.equal(pendingExpired(1000, 1000 + PENDING_MS + 1), true);
});
