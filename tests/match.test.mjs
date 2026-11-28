import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { normalise, toVec, vecToPoints, vecDistance, handCount, VEC_LEN } from '../js/engine/normalise.js';
import { dtw, resample } from '../js/engine/dtw.js';
import { matchStill, matchMoving, recognise, seen, DEFAULT_THRESHOLDS } from '../js/engine/match.js';

const fx = JSON.parse(readFileSync(new URL('./fixtures/points.json', import.meta.url)));

// ---------- helpers: fake people, left hands, size changes, noise, slow motion ----------
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const right = (pts) => ({ label: 'Right', points: pts });
const noisy = (pts, seed, sigma = 0.004) => {
  const r = rng(seed);
  const g = () => (r() + r() + r() - 1.5) * 2 * sigma;
  return pts.map(([x, y, z]) => [x + g(), y + g(), z + g()]);
};
const leftOf = (pts) => ({ label: 'Left', points: pts.map(([x, y, z]) => [1 - x, y, z]) });
const scaledShifted = (pts, k, dx, dy) => pts.map(([x, y, z]) => [x * k + dx, y * k + dy, z * k]);
const blend = (a, b, t) => a.map((p, i) => p.map((v, j) => v + (b[i][j] - v) * t));

// one recording = a few person-specific noisy takes of a still hand
function stillRecordings(pts, seed) {
  return ['p1', 'p2', 'p3'].flatMap((person, pi) =>
    [0, 1].map((take) => ({
      person,
      frames: [vecToPoints(normalise([right(noisy(pts, seed + pi * 10 + take))]))],
    })),
  );
}
// a moving take: list of 30 raw frames -> stored frames
const movingRecordings = (seq, seed) =>
  ['p1', 'p2', 'p3'].map((person, pi) => ({
    person,
    frames: seq.map((f, i) => vecToPoints(normalise([right(noisy(f, seed + pi * 100 + i, 0.003))]))),
  }));
// the same movement played at another speed (linear interpolation between recorded frames)
function atSpeed(seq, speed) {
  const n = Math.round(seq.length / speed);
  return Array.from({ length: n }, (_, i) => {
    const t = (i * (seq.length - 1)) / (n - 1);
    const lo = Math.floor(t);
    const hi = Math.min(seq.length - 1, lo + 1);
    return blend(seq[lo], seq[hi], t - lo);
  });
}
// an uneven version: slow start, quick finish
function warped(seq) {
  return Array.from({ length: seq.length }, (_, i) => {
    const t = Math.pow(i / (seq.length - 1), 1.6) * (seq.length - 1);
    const lo = Math.floor(t);
    const hi = Math.min(seq.length - 1, lo + 1);
    return blend(seq[lo], seq[hi], t - lo);
  });
}

const H = fx.hands;
const ctx = {
  templates: {
    flat: stillRecordings(H.flat, 100),
    fist: stillRecordings(H.fist, 200),
    point: stillRecordings(H.point, 300),
    peace: stillRecordings(H.peace, 400),
    grab: movingRecordings(fx.moving.grab, 500),
    ripple: movingRecordings(fx.moving.ripple, 600),
    clap: ['p1', 'p2', 'p3'].map((person, i) => ({
      person,
      frames: [vecToPoints(normalise(fx.twoHand.clap.map((h, k) => right(noisy(h, 700 + i * 2 + k)))))],
    })),
  },
  thresholds: {
    flat: { got: 0.12, close: 0.35 },
    fist: { got: 0.12, close: 0.35 },
    point: { got: 0.12, close: 0.35 },
    peace: { got: 0.12, close: 0.35 },
    grab: { got: 0.15, close: 0.4 },
    ripple: { got: 0.15, close: 0.4 },
    clap: { got: 0.15, close: 0.4 },
  },
  signs: [
    { id: 'flat', moving: false, hands: 1, camera: true },
    { id: 'fist', moving: false, hands: 1, camera: true },
    { id: 'point', moving: false, hands: 1, camera: true },
    { id: 'peace', moving: false, hands: 1, camera: true },
    { id: 'grab', moving: true, hands: 1, camera: true },
    { id: 'ripple', moving: true, hands: 1, camera: true },
    { id: 'clap', moving: false, hands: 2, camera: true },
  ],
};
const still = (rawHand, id, c = ctx) => matchStill(normalise([rawHand]), id, c);

// ---------- normalise ----------
test('normalise: wrist at 0,0,0, palm size 1, vec length 129, empty gives zeros', () => {
  const v = normalise([right(H.flat)]);
  assert.equal(v.length, VEC_LEN);
  assert.deepEqual([v[0], v[1], v[2]], [0, 0, 0]);
  assert.ok(Math.abs(Math.hypot(v[27], v[28], v[29]) - 1) < 1e-5, 'middle knuckle is 1 palm from the wrist');
  assert.equal(handCount(v), 1);
  assert.equal(handCount(normalise([])), 0);
  assert.equal(handCount(normalise(null)), 0);
});

test('normalise: stored template points round-trip through vecToPoints and toVec', () => {
  const v = normalise([right(H.point)]);
  const back = toVec(vecToPoints(v));
  assert.ok(vecDistance(v, back) < 1e-3);
});

// ---------- still signs ----------
test('same points give "got"', () => {
  const r = still(right(H.flat), 'flat');
  assert.equal(r.state, 'ok');
  assert.equal(r.band, 'got');
  assert.ok(r.dist < 0.12);
});

test('a mirrored left hand gives "got"', () => {
  assert.equal(still(leftOf(H.flat), 'flat').band, 'got');
  assert.equal(still(leftOf(H.peace), 'peace').band, 'got');
});

test('a scaled and shifted hand gives "got"', () => {
  const far = scaledShifted(H.point, 0.45, 0.2, -0.1);
  const near = scaledShifted(H.point, 2.1, -0.3, 0.1);
  assert.equal(still(right(far), 'point').band, 'got');
  assert.equal(still(right(near), 'point').band, 'got');
});

test('a normal amount of tracking jitter still gives "got"', () => {
  for (let seed = 1; seed <= 5; seed++) {
    assert.equal(still(right(noisy(H.fist, 9000 + seed)), 'fist').band, 'got');
  }
});

test('a different sign gives "again"', () => {
  const r = still(right(H.fist), 'flat');
  assert.equal(r.state, 'ok');
  assert.equal(r.band, 'again');
});

test('a small finger offset gives "close" and names the index finger (too bent: straighten)', () => {
  const r = still(right(H.flatIndexBent), 'flat');
  assert.equal(r.band, 'close');
  assert.equal(r.worstFinger, 'index');
  assert.equal(r.tip, 'Straighten your index finger a little');
});

test('a finger that is too straight is told to bend', () => {
  const c = {
    ...ctx,
    templates: { bent: stillRecordings(H.flatIndexBent, 900) },
    thresholds: { bent: { got: 0.12, close: 0.35 } },
    signs: [{ id: 'bent', moving: false, camera: true }],
  };
  const r = still(right(H.flat), 'bent', c);
  assert.equal(r.band, 'close');
  assert.equal(r.worstFinger, 'index');
  assert.equal(r.tip, 'Bend your index finger more');
});

test('the finger that is off is the one named, not always the index', () => {
  const pinkyBent = H.flat.map((p, i) => (i >= 17 ? [p[0] + 0.0, p[1] + 0.05, p[2] - 0.03] : p));
  const r = still(right(pinkyBent), 'flat');
  assert.equal(r.state, 'ok');
  assert.equal(r.worstFinger, 'pinky');
});

test('no hands in the picture says cannot-see, never "again"', () => {
  const r = matchStill(normalise([]), 'flat', ctx);
  assert.equal(r.state, 'cannot-see');
  assert.equal(r.band, undefined);
});

test('a sign with no recorded examples is not ready', () => {
  assert.deepEqual(matchStill(normalise([right(H.flat)]), 'water', ctx), { state: 'not-ready' });
  assert.deepEqual(matchMoving([normalise([right(H.flat)])], 'water', ctx), { state: 'not-ready' });
});

test('a sign with examples but no thresholds uses the stated defaults', () => {
  const c = { ...ctx, thresholds: {} };
  const r = still(right(H.flat), 'flat', c);
  assert.equal(r.state, 'ok');
  assert.equal(r.band, 'got');
  assert.equal(r.defaults, true);
  assert.ok(DEFAULT_THRESHOLDS.got < DEFAULT_THRESHOLDS.close);
});

// ---------- seen ----------
test('seen is the share of frames with hands', () => {
  const frames = [[right(H.flat)], [], null, [right(H.flat)]];
  assert.equal(seen(frames), 0.5);
  assert.equal(seen([]), 0);
  assert.equal(seen([normalise([right(H.flat)]), normalise([])]), 0.5);
});

test('under half the frames with hands gives cannot-see for a moving sign', () => {
  const live = fx.moving.grab.map((f, i) => (i % 3 === 0 ? [right(f)] : []));
  const r = matchMoving(live, 'grab', ctx);
  assert.equal(r.state, 'cannot-see');
  assert.ok(r.seen < 0.5);
});

test('a two-hand sign with only one hand in view gives cannot-see, not "again"', () => {
  assert.equal(matchStill(normalise(fx.twoHand.clap.map(right)), 'clap', ctx).band, 'got');
  const oneHand = matchStill(normalise([right(fx.twoHand.clap[0])]), 'clap', ctx);
  assert.equal(oneHand.state, 'cannot-see');
});

// ---------- moving signs (dynamic time warping) ----------
test('a moving sign played at the recorded speed gives "got"', () => {
  const r = matchMoving(fx.moving.grab.map((f) => [right(f)]), 'grab', ctx);
  assert.equal(r.band, 'got');
});

test('a moving sign played at 0.6x speed still gives "got"', () => {
  const slow = atSpeed(fx.moving.grab, 0.6);
  assert.equal(slow.length, 50);
  const r = matchMoving(slow.map((f) => [right(f)]), 'grab', ctx);
  assert.equal(r.band, 'got');
});

test('uneven timing still matches, and warping beats frame-by-frame comparison', () => {
  const live = warped(fx.moving.grab);
  const r = matchMoving(live.map((f) => [right(f)]), 'grab', ctx);
  assert.equal(r.band, 'got');
  const a = resample(live.map((f) => normalise([right(f)])), 30);
  const b = fx.moving.grab.map((f) => normalise([right(f)]));
  const lockstep = a.reduce((s, v, i) => s + vecDistance(v, b[i], 63), 0) / a.length;
  assert.ok(dtw(a, b, { band: 6, len: 63 }).cost < lockstep, 'DTW cost is below the straight comparison');
});

test('a different movement gives "again" (a peace sign held still is not a grab)', () => {
  const held = Array.from({ length: 30 }, () => [right(H.peace)]);
  const r = matchMoving(held, 'grab', ctx);
  assert.equal(r.state, 'ok');
  assert.equal(r.band, 'again');
});

test('a similar movement is no better than "close" (ripple against grab)', () => {
  const r = matchMoving(fx.moving.ripple.map((f) => [right(f)]), 'grab', ctx);
  assert.notEqual(r.band, 'got');
});

test('dtw: identical sequences cost 0 and the path runs corner to corner', () => {
  const s = fx.moving.grab.map((f) => normalise([right(f)]));
  const r = dtw(s, s, { band: 6 });
  assert.ok(r.cost < 1e-6);
  assert.deepEqual(r.path[0], [0, 0]);
  assert.deepEqual(r.path[r.path.length - 1], [29, 29]);
});

// ---------- recognise ----------
test('recognise returns the right best and sure=true when it stands clear', () => {
  const r = recognise(normalise([right(noisy(H.peace, 77))]), ctx);
  assert.equal(r.state, 'ok');
  assert.equal(r.best.signId, 'peace');
  assert.equal(r.best.band, 'got');
  assert.equal(r.sure, true);
  assert.ok(r.second && r.second.signId !== 'peace');
});

test('recognise finds a moving sign from a frame sequence', () => {
  const r = recognise(atSpeed(fx.moving.ripple, 0.8).map((f) => [right(f)]), ctx);
  assert.equal(r.best.signId, 'ripple');
  assert.equal(r.sure, true);
});

test('recognise gives sure=false when the best and the second are close', () => {
  const between = blend(H.flat, H.flatIndexBent, 0.5);
  const c = {
    ...ctx,
    templates: { flat: ctx.templates.flat, bent: stillRecordings(H.flatIndexBent, 800) },
    thresholds: { flat: { got: 0.12, close: 0.35 }, bent: { got: 0.12, close: 0.35 } },
    signs: [
      { id: 'flat', moving: false, camera: true },
      { id: 'bent', moving: false, camera: true },
    ],
  };
  const r = recognise(normalise([right(between)]), c);
  assert.equal(r.state, 'ok');
  assert.deepEqual([r.best.signId, r.second.signId].sort(), ['bent', 'flat']);
  assert.equal(r.sure, false);
});

test('recognise gives sure=false when nothing is close (unknown sign)', () => {
  const r = recognise(normalise([right(H.three)]), ctx);
  assert.equal(r.sure, false);
  assert.equal(r.best.band, 'again');
});

test('recognise says cannot-see with no hands and skips watch-only signs', () => {
  assert.equal(recognise(normalise([]), ctx).state, 'cannot-see');
  const c = { ...ctx, signs: ctx.signs.map((s) => (s.id === 'peace' ? { ...s, camera: false } : s)) };
  const r = recognise(normalise([right(H.peace)]), c);
  assert.notEqual(r.best.signId, 'peace');
});
