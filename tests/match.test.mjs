import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { normalise, toVec, vecToPoints, vecDistance, handCount, VEC_LEN } from '../js/engine/normalise.js';
import { dtw, resample } from '../js/engine/dtw.js';
import { matchStill, matchMoving, recognise, seen, DEFAULT_THRESHOLDS } from '../js/engine/match.js';
import * as M from '../js/engine/match.js';
import * as N from '../js/engine/normalise.js';
const POS = N.POS ?? 129; // namespace reads, so this file also runs against the engine before A1 (the before/after report)
const PATH_TIP = M.PATH_TIP;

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
test('normalise: wrist at 0,0,0, palm size 1, vec length 132 (shape + where the hand is), empty gives zeros', () => {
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
  // A1: where the hand is in the picture survives storage (a 22nd point), so a moving template keeps its path
  const moved = toVec(vecToPoints(normalise([right(scaledShifted(H.point, 1, 0.2, -0.1))])));
  assert.equal(vecToPoints(v).length, 22);
  assert.ok(Math.abs(moved[POS] - back[POS] - 0.2) < 1e-3 && Math.abs(moved[POS + 1] - back[POS + 1] + 0.1) < 1e-3);
  assert.ok(vecDistance(moved, back) < 1e-3, 'the hand shape distance ignores where the hand is');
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

// ---------- A1: a moving sign is judged on where the hand goes, not only its shape ----------
// "wave": an open hand that travels diagonally across the picture, shape unchanged (the audit's synthetic Hello)
const WAVE = Array.from({ length: 30 }, (_, i) => scaledShifted(H.flat, 1, (0.3 * i) / 29, (-0.24 * i) / 29));
const wctx = {
  templates: { wave: movingRecordings(WAVE, 1100), flat: stillRecordings(H.flat, 1200) },
  thresholds: { wave: { got: 0.15, close: 0.4 }, flat: { got: 0.12, close: 0.35 } },
  signs: [{ id: 'wave', moving: true, hands: 1, camera: true }, { id: 'flat', moving: false, hands: 1, camera: true }],
};
const play = (seq) => seq.map((f) => [right(f)]);

test('A1: the open hand moving along the path gives "got"', () => {
  assert.equal(matchMoving(play(WAVE), 'wave', wctx).band, 'got');
});

test('A1: the same open hand held still is not "got" against a moving template (start, middle or end of the path)', () => {
  for (const at of [0, 15, 29]) {
    const r = matchMoving(play(Array(30).fill(WAVE[at])), 'wave', wctx);
    assert.equal(r.state, 'ok');
    assert.notEqual(r.band, 'got', `held at frame ${at}: ${r.band} ${r.dist.toFixed(3)}`);
  }
});

test('A1: the movement played backwards is not "got"', () => {
  const r = matchMoving(play(WAVE.slice().reverse()), 'wave', wctx);
  assert.notEqual(r.band, 'got', `${r.band} ${r.dist.toFixed(3)}`);
});

test('A1: the right movement at 0.6x speed, or smaller and elsewhere in the picture, still gives "got"', () => {
  const slow = atSpeed(WAVE, 0.6);
  assert.equal(slow.length, 50);
  assert.equal(matchMoving(play(slow), 'wave', wctx).band, 'got');
  // a signer further from the camera, off to one side: half the size, same path in palm sizes
  const far = WAVE.map((f) => scaledShifted(f, 0.5, -0.1, 0.2));
  assert.equal(matchMoving(play(far), 'wave', wctx).band, 'got');
});

test('A1: the hand finder flipping Left/Right on single frames does not throw the path across the picture', () => {
  // the label is wrong on every 6th frame (what the live finder does on the ISLRTC clips); the points are the same
  const live = WAVE.map((f, i) => [{ label: i % 6 === 3 ? 'Left' : 'Right', points: f }]);
  const r = matchMoving(live, 'wave', wctx);
  const clean = matchMoving(WAVE.map((f) => [{ label: 'Right', points: f }]), 'wave', wctx);
  // exactly the clean score: the flipped frames are fixed before resampling, so none is blended into its neighbours
  assert.ok(Math.abs(r.dist - clean.dist) < 1e-4, `flipped ${r.band} ${r.dist.toFixed(4)} vs clean ${clean.dist.toFixed(4)}`);
  assert.equal(r.band, clean.band);
  // and a left-handed signer (every frame mirrored and labelled Left) still matches as a whole
  const lefty = WAVE.map((f) => [leftOf(f)]);
  assert.equal(matchMoving(lefty, 'wave', wctx).band, 'got');
});

test('A1: the hand rising into the picture before the sign and dropping after it does not spoil it', () => {
  // a 2 s capture of a 1.3 s sign: 8 frames of the hand coming up from below to the start, the sign, 8 frames going down
  const up = Array.from({ length: 8 }, (_, i) => scaledShifted(WAVE[0], 1, 0, 0.4 * (1 - i / 8)));
  const down = Array.from({ length: 8 }, (_, i) => scaledShifted(WAVE[29], 1, 0, 0.4 * ((i + 1) / 8)));
  const r = matchMoving(play([...up, ...WAVE, ...down]), 'wave', wctx);
  assert.equal(r.band, 'got', `${r.band} ${r.dist.toFixed(3)}`);
  // and the window search does not rescue a hand that rises, holds still and drops
  const still = matchMoving(play([...up, ...Array(30).fill(WAVE[0]), ...down]), 'wave', wctx);
  assert.notEqual(still.band, 'got', `${still.band} ${still.dist.toFixed(3)}`);
  const back = matchMoving(play([...up, ...WAVE.slice().reverse(), ...down]), 'wave', wctx);
  assert.notEqual(back.band, 'got', `${back.band} ${back.dist.toFixed(3)}`);
});

test('A1: a "close" that is mostly the path says so in the tip', () => {
  // goes only 0.1 of the way. At PATH_WEIGHT 0.4 (DECISIONS 25) 0.4 of the way is still "got" (0.126 under 0.15): a
  // smaller movement is still the sign. Was 0.4 of the way at PATH_WEIGHT 0.75.
  const short = WAVE.map((f, i) => scaledShifted(f, 1, (-0.27 * i) / 29, (0.216 * i) / 29));
  const r = matchMoving(play(short), 'wave', wctx);
  assert.equal(r.band, 'close', `${r.band} ${r.dist.toFixed(3)}`);
  assert.equal(r.tip, PATH_TIP);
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
  // A6: only signs inside their own range can be second; here none is, so there is no runner-up
  assert.ok(r.second === null || (r.second.signId !== 'peace' && r.second.band !== 'again'));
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
  assert.equal(r.second, null);
});

// ---------- A6: "again" candidates never win over one inside its range ----------
// The audit's case: A at .21 with got/close .20/.20 ("again", ratio 1.05) and B at .17 with .10/.30 ("close", ratio 1.7).
function a6ctx() {
  const live = normalise([right(blend(H.flat, H.flatIndexBent, 0.5))]);
  const base = {
    templates: { a: stillRecordings(H.flat, 1300), b: stillRecordings(H.flatIndexBent, 1400) },
    thresholds: {},
    signs: [{ id: 'a', moving: false, hands: 1, camera: true }, { id: 'b', moving: false, hands: 1, camera: true }],
  };
  const dA = matchStill(live, 'a', base).dist;
  const dB = matchStill(live, 'b', base).dist;
  // A sits just past its range; B is inside its "close" band
  base.thresholds = { a: { got: dA / 1.05, close: dA / 1.05 }, b: { got: dB / 1.7, close: dB * 1.2 } };
  return { live, c: base };
}

test('A6: an "again" sign with a lower ratio does not hide a "close" one', () => {
  const { live, c } = a6ctx();
  assert.equal(matchStill(live, 'a', c).band, 'again');
  assert.equal(matchStill(live, 'b', c).band, 'close');
  const r = recognise(live, c);
  assert.equal(r.state, 'ok');
  assert.equal(r.best.signId, 'b');
  assert.equal(r.best.band, 'close');
  assert.equal(r.second, null, 'A is outside its range, so it is not a runner-up');
});

test('A6: a single "close" candidate is the answer and sure (nothing else is inside its range)', () => {
  const { live, c } = a6ctx();
  const r = recognise(live, c);
  assert.equal(r.sure, true);
  assert.ok(r.best.tip, 'a close answer carries its tip');
});

test('A6: two signs inside their ranges still give a runner-up', () => {
  const { live, c } = a6ctx();
  c.thresholds.a = { got: 0.01, close: 1 }; // now A is "close" too
  const r = recognise(live, c);
  assert.deepEqual([r.best.signId, r.second.signId].sort(), ['a', 'b']);
});

// ---------- A5: the app uses exactly the limits written, and never checks an uncalibrated sign ----------
test('A5: an uncalibrated sign is not checked (not-ready), never "Got it" on the default limits', () => {
  for (const t of [{ got: null, close: null, uncalibrated: true }, { got: 0, close: 0 }, { got: 0.2, close: 0.1 }]) {
    const c = { ...ctx, thresholds: { ...ctx.thresholds, flat: t } };
    const r = still(right(H.flat), 'flat', c);
    assert.equal(r.state, 'not-ready', JSON.stringify(t));
    assert.equal(r.band, undefined);
    assert.notEqual(recognise(normalise([right(H.flat)]), c).best?.signId, 'flat');
  }
});

test('A5: the boundary is exactly the written number', () => {
  const d = still(right(H.flat), 'flat').dist;
  const at = { ...ctx, thresholds: { ...ctx.thresholds, flat: { got: d, close: d * 2 } } };
  assert.equal(still(right(H.flat), 'flat', at).band, 'got');
  const under = { ...ctx, thresholds: { ...ctx.thresholds, flat: { got: d * 0.999, close: d * 2 } } };
  assert.equal(still(right(H.flat), 'flat', under).band, 'close');
});

test('recognise says cannot-see with no hands and skips watch-only signs', () => {
  assert.equal(recognise(normalise([]), ctx).state, 'cannot-see');
  const c = { ...ctx, signs: ctx.signs.map((s) => (s.id === 'peace' ? { ...s, camera: false } : s)) };
  const r = recognise(normalise([right(H.peace)]), c);
  assert.notEqual(r.best.signId, 'peace');
});
