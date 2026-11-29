// Camera check: compare what the camera saw with recorded examples. Pure functions, no dependencies.
//
// Where the examples and limits come from (the "ctx"):
//   ctx.templates   js/data/templates.json  {signId: [{person, frames: [[ [x,y,z] x21 or x43 ]]}]}
//   ctx.thresholds  eval/thresholds.json    {signId: {got, close}}  distances in palm sizes
//   ctx.signs       js/data/signs.json rows (id, moving, hands, camera); optional
// Every function takes ctx as its last argument. Leave it out and the one set by configure() is used.
import { toVec, handCount, vecDistance, HAND_LEN, SHAPE_LEN, POS, VEC_LEN } from './normalise.js';
import { dtw, resample, DTW_BAND, DTW_FRAMES } from './dtw.js';
import { fingerErrors, tipText } from './tips.js';

// Moving signs are judged on the hand shape AND on the path of the wrist. Each frame's shape is wrist-centred, so the
// shape alone cannot tell a hand held still from the same hand moving. The path is where the wrist is, in palm sizes,
// from the mean wrist position of the take (so where the take starts or stops does not shift it). A frame's distance is
//   sqrt(shape^2 + (PATH_WEIGHT x wrist gap / the recording's path size)^2)
// where the path size is the root mean square of the recording's own path (never under PATH_FLOOR palm sizes, so a
// sign that hardly moves is not judged on jitter). A hand held still is about one path size off, so it costs about
// PATH_WEIGHT for every moving sign, whether the sign moves a little (Hello) or a lot (Water). A sign whose wrist
// hardly travels (Food: the fingers tap the mouth, the wrist stays put) cannot be told from a held hand this way, so
// it is watch only (DECISIONS.md 18).
// 0.4 from a 0 / 0.25 / 0.4 / 0.5 / 0.75 sweep with a real second person (p1, 2026-11-29, DECISIONS 25): at 0.75 the
// path alone put every p1 take 0.3 to 0.4 over "Got it" (first set to 0.75 from the ISLRTC takes only, DECISIONS 18).
export const PATH_WEIGHT = 0.4;
export const PATH_FLOOR = 0.5; // a path under half a palm is tracking jitter and the hand settling, not the sign

export const DEFAULT_THRESHOLDS = Object.freeze({ got: 0.18, close: 0.35 });
export const MIN_SEEN = 0.5; // under this share of frames with hands: "I can't see your hands"
export const K_NEAREST = 3; // a sign's distance is the mean of its k nearest recordings
export const SURE_RATIO = 1.25; // recognise: second must be this many times worse than best
export const SURE_GAP = 0.15; // ...and at least this far behind, in multiples of "got"

let shared = { templates: {}, thresholds: {}, signs: [] };
export function configure(ctx) {
  shared = { templates: {}, thresholds: {}, signs: [], ...ctx };
  return shared;
}

// ---------- input handling ----------
function isVec(x) {
  return ArrayBuffer.isView(x) || (Array.isArray(x) && typeof x[0] === 'number');
}
function toVecs(frames) {
  return Array.from(frames, (f) => toVec(f));
}
// What a caller gave us: one vec, or a sequence of frames.
function analyse(input) {
  if (input == null) return { single: true, vecs: [new Float32Array(VEC_LEN)] };
  if (isVec(input)) return { single: true, vecs: [toVec(input)] };
  return { single: false, vecs: toVecs(input) };
}

// seen(frames, need = 1) -> share of frames (0..1) that hold at least `need` hands.
export function seen(frames, need = 1) {
  const { vecs } = analyse(frames);
  if (!vecs.length) return 0;
  let n = 0;
  for (const v of vecs) if (handCount(v) >= need) n++;
  return n / vecs.length;
}

// ---------- the wrist path of a moving sign ----------
// withPath(vecs) -> {vecs, ok, size}. Copies of the vecs whose position numbers [POS, POS+1] now hold the wrist's offset
// from the take's mean wrist position, in palm sizes (the median palm size of the take), [POS+2] = 0. size: root mean
// square of those offsets. ok is false when a frame does not know where it was in the picture (an old 21/43-point
// recording); the path is then left out.
export function withPath(vecs) {
  const scales = [];
  for (const v of vecs) {
    if (!(v[POS + 2] > 0)) return { vecs, ok: false };
    scales.push(v[POS + 2]);
  }
  if (!vecs.length) return { vecs, ok: false };
  scales.sort((a, b) => a - b);
  const s = scales[Math.floor(scales.length / 2)];
  let mx = 0;
  let my = 0;
  for (const v of vecs) {
    mx += v[POS];
    my += v[POS + 1];
  }
  mx /= vecs.length;
  my /= vecs.length;
  const out = vecs.map((v) => {
    const c = Float32Array.from(v);
    c[POS] = (v[POS] - mx) / s;
    c[POS + 1] = (v[POS + 1] - my) / s;
    c[POS + 2] = 0;
    return c;
  });
  let ss = 0;
  for (const c of out) ss += c[POS] * c[POS] + c[POS + 1] * c[POS + 1];
  return { vecs: out, ok: true, size: Math.sqrt(ss / out.length) };
}

// oneSide(vecs) -> every frame mirrored the same way as the take's majority. normalise() mirrors a hand labelled
// "Left" (every x of the shape and the wrist x); the hand finder flips that label on single frames, which mirrors the
// shape and throws the wrist across the picture (and resampling would blend it into the frames around it). The
// picture x itself is never negative, so the sign of the stored wrist x is the label: a frame on the minority side is
// mirrored back whole (a left-handed take stays mirrored as a whole). Run it before resample().
export function oneSide(vecs) {
  let neg = 0;
  let known = 0;
  for (const v of vecs) {
    if (v[POS] < 0) neg++;
    if (v[POS] !== 0) known++;
  }
  const side = neg * 2 > known ? -1 : 1;
  return vecs.map((v) => {
    if (Math.sign(v[POS]) === side || v[POS] === 0) return v;
    const c = Float32Array.from(v);
    for (let i = 0; i < SHAPE_LEN; i += 3) c[i] = -c[i];
    c[POS] = -c[POS];
    return c;
  });
}

// A live capture holds more than the sign: the hand rising into the picture before it and dropping after it (the
// recordings are cut to the sign). A moving sign is scored on the best window of the live take: up to TRIM_MAX of the
// frames off each end in steps of TRIM_STEP, keeping at least KEEP_MIN. Trimming never helps a hand held still or
// moving the wrong way (every window of it is still or reversed), and the thresholds are measured with the same windows.
export const TRIM_STEP = 0.1;
export const TRIM_MAX = 0.3;
export const KEEP_MIN = 0.5;
export function liveWindows(n) {
  const out = [];
  const steps = Math.round(TRIM_MAX / TRIM_STEP);
  for (let i = 0; i <= steps; i++) {
    for (let j = 0; j <= steps; j++) {
      if ((i + j) * TRIM_STEP > 1 - KEEP_MIN + 1e-9) continue;
      const s = Math.round(i * TRIM_STEP * n);
      const e = n - Math.round(j * TRIM_STEP * n);
      if (e - s >= 4 && !out.some(([a, b]) => a === s && b === e)) out.push([s, e]);
    }
  }
  return out;
}

// Frame distance for two path vecs: sqrt(shape distance^2 + (PATH_WEIGHT x wrist gap / size)^2), size = the
// recording's path size (at least PATH_FLOOR). When the wrists follow the same path this is exactly the shape distance.
export function motionDistance(a, b, len = SHAPE_LEN, size = 1) {
  const shape = vecDistance(a, b, len);
  const p = pathGap(a, b, size);
  return Math.sqrt(shape * shape + p * p);
}
// One frame's path cost is capped at PATH_CAP, so one stray detection (a ghost hand, a wrong frame) cannot sink a take;
// a hand held still costs about PATH_WEIGHT per frame, well under the cap.
export const PATH_CAP = 2 * PATH_WEIGHT;
function pathGap(a, b, size) {
  return Math.min(PATH_CAP, (PATH_WEIGHT * Math.hypot(a[POS] - b[POS], a[POS + 1] - b[POS + 1])) / Math.max(size, PATH_FLOOR));
}
// The part of a frame pair's squared distance that is the path (for the tip).
function pathShare(a, b, len, size) {
  const s = vecDistance(a, b, len) ** 2;
  const p = pathGap(a, b, size) ** 2;
  return s + p > 0 ? p / (s + p) : 0;
}
export const PATH_TIP = 'Move your hand along the path in the clip';

// ---------- what we know about a sign ----------
const prepared = new WeakMap(); // templates object -> Map(signId -> prepared recordings)

function prepare(ctx, signId) {
  const recs = ctx.templates && ctx.templates[signId];
  if (!Array.isArray(recs) || !recs.length) return null;
  let byId = prepared.get(ctx.templates);
  if (!byId) prepared.set(ctx.templates, (byId = new Map()));
  let p = byId.get(signId);
  if (p && p.source === recs) return p;
  const out = [];
  let hands = 1;
  for (const r of recs) {
    if (!r || !Array.isArray(r.frames) || !r.frames.length) continue;
    const vecs = r.frames.map((f) => toVec(f));
    for (const v of vecs) hands = Math.max(hands, handCount(v));
    out.push({ vecs, res: null });
  }
  if (!out.length) return null;
  p = { source: recs, recs: out, hands, len: hands === 2 ? SHAPE_LEN : HAND_LEN };
  byId.set(signId, p);
  return p;
}

function signRow(ctx, signId) {
  return (ctx.signs || []).find((s) => s.id === signId) || null;
}
function isMoving(ctx, signId) {
  const row = signRow(ctx, signId);
  if (row && typeof row.moving === 'boolean') return row.moving;
  const rec = ((ctx.templates || {})[signId] || [])[0];
  return !!(rec && rec.moving);
}
// The limits used are exactly the ones in ctx.thresholds. A sign with no entry at all uses DEFAULT_THRESHOLDS and says
// so (defaults: true). A sign whose entry is there but not usable (calibration could not tell it from another sign:
// {got: null, uncalibrated: true}, or got <= 0, or close < got) is not checked at all: null.
function limits(ctx, signId) {
  const th = ctx.thresholds || {};
  if (!Object.prototype.hasOwnProperty.call(th, signId)) return { ...DEFAULT_THRESHOLDS, defaults: true };
  const t = th[signId];
  if (t && !t.uncalibrated && typeof t.got === 'number' && typeof t.close === 'number' && t.got > 0 && t.close >= t.got) {
    return { got: t.got, close: t.close, defaults: false };
  }
  return null;
}
export function bandFor(dist, { got, close }) {
  return dist <= got ? 'got' : dist <= close ? 'close' : 'again';
}
function meanOfSmallest(list, k) {
  const s = list.slice().sort((a, b) => a.dist - b.dist);
  const n = Math.min(k, s.length);
  let sum = 0;
  for (let i = 0; i < n; i++) sum += s[i].dist;
  return { dist: sum / n, nearest: s[0] };
}

// ---------- scoring one sign ----------
// Returns {state:"not-ready"} | {state:"cannot-see", seen} | {state:"ok", band, dist, ...detail}
function scoreSign(a, signId, ctx, detail) {
  const prep = prepare(ctx, signId);
  if (!prep) return { state: 'not-ready' };
  const lim = limits(ctx, signId);
  if (!lim) return { state: 'not-ready', uncalibrated: true };
  const share = seen(a.vecs, prep.hands);
  const kept = a.vecs.filter((v) => handCount(v) >= prep.hands);
  if (share < MIN_SEEN || !kept.length) return { state: 'cannot-see', seen: share };
  const moving = isMoving(ctx, signId);
  let dist;
  let pair = null; // [live vec, example vec] that sits furthest apart, for the tip
  let pairs = null;
  let usedPath = false;
  if (moving) {
    if (kept.length < 4) return { state: 'cannot-see', seen: share };
    const side = oneSide(kept);
    let m = null;
    for (const [s, e] of liveWindows(side.length)) {
      const live = withPath(resample(side.slice(s, e), DTW_FRAMES));
      const rows = prep.recs.map((r) => {
        if (!r.res) r.res = withPath(resample(oneSide(r.vecs), DTW_FRAMES));
        const both = live.ok && r.res.ok; // the path counts only when both sides know it
        const size = r.res.size;
        const dist = both ? (x, y, len) => motionDistance(x, y, len, size) : vecDistance;
        const d = dtw(live.vecs, r.res.vecs, { band: DTW_BAND, len: prep.len, dist });
        return { dist: d.cost, path: d.path, live: live.vecs, example: r.res.vecs, both, size };
      });
      const w = meanOfSmallest(rows, K_NEAREST);
      if (!m || w.dist < m.dist) m = w;
    }
    dist = m.dist;
    usedPath = m.nearest.both ? m.nearest.size : false;
    if (detail) pairs = m.nearest.path.map(([i, j]) => [m.nearest.live[i], m.nearest.example[j]]);
  } else {
    // still sign: each recording counts once, by its best frame; a sequence counts by its median frame
    const perFrame = kept.map((v) => {
      const rows = prep.recs.map((r) => {
        let best = { dist: Infinity, ex: null };
        for (const f of r.vecs) {
          const d = vecDistance(v, f, prep.len);
          if (d < best.dist) best = { dist: d, ex: f };
        }
        return best;
      });
      const m = meanOfSmallest(rows, K_NEAREST);
      return { dist: m.dist, live: v, ex: m.nearest.ex };
    });
    perFrame.sort((x, y) => x.dist - y.dist);
    const mid = perFrame[Math.floor((perFrame.length - 1) / 2)];
    dist = mid.dist;
    if (detail) pair = [mid.live, mid.ex];
  }
  const band = bandFor(dist, lim);
  const out = { state: 'ok', band, dist, defaults: lim.defaults, worstFinger: null, tip: null };
  if (detail && band === 'close') {
    const w = worstOf(pair, pairs);
    out.worstFinger = w.finger;
    out.worstHand = w.hand;
    out.tip = w.text;
    // when most of the gap is where the hand went, not its shape, say that instead of blaming a finger
    if (usedPath !== false && pairs.reduce((s, [x, y]) => s + pathShare(x, y, prep.len, usedPath), 0) / pairs.length > 0.5) out.tip = PATH_TIP;
  }
  return out;
}

// the finger furthest from the example (for a moving sign: summed along the matched path)
function worstOf(pair, pairs) {
  const list = pairs || [pair];
  const total = new Map();
  for (const [live, ex] of list) {
    for (const r of fingerErrors(live, ex)) {
      const key = `${r.hand}:${r.finger}`;
      const cur = total.get(key) || { hand: r.hand, finger: r.finger, error: 0, live, ex, top: -1 };
      cur.error += r.error;
      if (r.error > cur.top) {
        cur.top = r.error;
        cur.live = live;
        cur.ex = ex;
      }
      total.set(key, cur);
    }
  }
  let worst = null;
  for (const t of total.values()) if (!worst || t.error > worst.error) worst = t;
  return { hand: worst.hand, finger: worst.finger, text: tipText(worst.live, worst.ex, worst) };
}

// ---------- public contract ----------
// matchStill(vecOrFrames, signId, ctx) -> {state:"ok", band:"got"|"close"|"again", dist, worstFinger, tip, ...}
//   | {state:"cannot-see", seen} | {state:"not-ready"}
export function matchStill(input, signId, ctx = shared) {
  return scoreSign(analyse(input), signId, ctx, true);
}

// matchMoving(frames, signId, ctx) -> same shape; frames about 30 long, dynamic time warping, band 6.
export function matchMoving(frames, signId, ctx = shared) {
  return scoreSign(analyse(frames), signId, ctx, true);
}

// recognise(vecOrFrames, ctx) -> {state, best, second, sure}
// best / second: {signId, dist, ratio, band} (ratio = dist / the sign's "got" limit; lower is better) or null.
// Only signs inside their own accepted range ("got" or "close") can be best or second: "again" signs are dropped
// first, so an "again" sign with a low ratio never hides a "close" one.
//   - two or more accepted: best and second are the two lowest ratios; sure when second is clearly worse
//     (ratio >= SURE_RATIO x best's and at least SURE_GAP behind).
//   - exactly one accepted (got or close): it is best, second is null and sure is true. No other sign is inside its
//     range, and each sign's range was set under its closest other sign, so there is nothing to ask "A or B?" about.
//   - none accepted: best is the lowest-ratio sign (band "again", so "I don't know this sign yet"), second null, sure false.
export function recognise(input, ctx = shared) {
  const a = analyse(input);
  const none = { best: null, second: null, sure: false };
  const share = seen(a.vecs, 1);
  if (share < MIN_SEEN) return { state: 'cannot-see', seen: share, ...none };
  const ids = ctx.signs && ctx.signs.length ? ctx.signs.filter((s) => s.camera !== false).map((s) => s.id) : Object.keys(ctx.templates || {});
  const scored = [];
  for (const id of ids) {
    if (a.single && isMoving(ctx, id)) continue; // one picture cannot show a movement
    const r = scoreSign(a, id, ctx, false);
    if (r.state !== 'ok') continue;
    scored.push({ signId: id, dist: r.dist, ratio: r.dist / limits(ctx, id).got, band: r.band });
  }
  if (!scored.length) return { state: 'not-ready', ...none };
  scored.sort((x, y) => x.ratio - y.ratio);
  const accepted = scored.filter((s) => s.band !== 'again');
  if (!accepted.length) return { state: 'ok', best: scored[0], second: null, sure: false };
  const best = accepted[0];
  const second = accepted[1] || null;
  const sure = !second || (second.ratio >= best.ratio * SURE_RATIO && second.ratio - best.ratio >= SURE_GAP);
  if (best.band === 'close') {
    const d = scoreSign(a, best.signId, ctx, true);
    best.worstFinger = d.worstFinger;
    best.tip = d.tip;
  }
  return { state: 'ok', best, second, sure };
}
