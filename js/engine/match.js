// Camera check: compare what the camera saw with recorded examples. Pure functions, no dependencies.
//
// Where the examples and limits come from (the "ctx"):
//   ctx.templates   js/data/templates.json  {signId: [{person, frames: [[ [x,y,z] x21 or x43 ]]}]}
//   ctx.thresholds  eval/thresholds.json    {signId: {got, close}}  distances in palm sizes
//   ctx.signs       js/data/signs.json rows (id, moving, hands, camera); optional
// Every function takes ctx as its last argument. Leave it out and the one set by configure() is used.
import { toVec, handCount, vecDistance, HAND_LEN, VEC_LEN } from './normalise.js';
import { dtw, resample, DTW_BAND, DTW_FRAMES } from './dtw.js';
import { fingerErrors, tipText } from './tips.js';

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
  p = { source: recs, recs: out, hands, len: hands === 2 ? VEC_LEN : HAND_LEN };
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
function limits(ctx, signId) {
  const t = ctx.thresholds && ctx.thresholds[signId];
  if (t && t.got > 0 && t.close >= t.got) return { got: t.got, close: t.close, defaults: false };
  return { ...DEFAULT_THRESHOLDS, defaults: true };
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
  const share = seen(a.vecs, prep.hands);
  const kept = a.vecs.filter((v) => handCount(v) >= prep.hands);
  if (share < MIN_SEEN || !kept.length) return { state: 'cannot-see', seen: share };
  const moving = isMoving(ctx, signId);
  const lim = limits(ctx, signId);
  let dist;
  let pair = null; // [live vec, example vec] that sits furthest apart, for the tip
  let pairs = null;
  if (moving) {
    if (kept.length < 4) return { state: 'cannot-see', seen: share };
    const live = resample(kept, DTW_FRAMES);
    const rows = prep.recs.map((r) => {
      if (!r.res) r.res = resample(r.vecs, DTW_FRAMES);
      const d = dtw(live, r.res, { band: DTW_BAND, len: prep.len });
      return { dist: d.cost, path: d.path, example: r.res };
    });
    const m = meanOfSmallest(rows, K_NEAREST);
    dist = m.dist;
    if (detail) pairs = m.nearest.path.map(([i, j]) => [live[i], m.nearest.example[j]]);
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
  const best = scored[0];
  const second = scored[1] || null;
  const sure = best.band !== 'again' && (!second || (second.ratio >= best.ratio * SURE_RATIO && second.ratio - best.ratio >= SURE_GAP));
  if (best.band === 'close') {
    const d = scoreSign(a, best.signId, ctx, true);
    best.worstFinger = d.worstFinger;
    best.tip = d.tip;
  }
  return { state: 'ok', best, second, sure };
}
