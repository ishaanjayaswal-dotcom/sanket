// Hand points -> one comparable vector. Pure functions, no dependencies.
//
// A "vec" is a Float32Array of VEC_LEN (132) numbers:
//   [0..62]    hand A, 21 points x (x,y,z), wrist at 0,0,0, scaled so wrist->middle knuckle = 1
//   [63..125]  hand B, same layout (all zeros when only one hand is seen)
//   [126..128] where hand B's wrist is relative to hand A's wrist, same scale (0,0,0 when one hand)
//   [129..131] where hand A sits in the picture: wrist x, wrist y (in picture heights, x mirrored for a Left hand) and
//              hand A's palm size (picture heights). Not hand shape: a sequence turns it into the wrist's path
//              (match.js). 0,0,0 = not known (a recording stored with 21 or 43 points).
// The first SHAPE_LEN (129) numbers are the hand shape; all zeros there means "no hand seen".
//
// The picture's shape is fixed BEFORE this file: MediaPipe gives x as a share of the picture's width and y of its
// height, so js/engine/landmarks.js readHands() (and eval/clip_recordings.mjs for the references) multiply every x by
// width / height. Points arriving here are in true proportions (picture heights); nothing here scales them again.

export const POINTS = 21;
export const HAND_LEN = POINTS * 3; // 63
export const SHAPE_LEN = HAND_LEN * 2 + 3; // 129
export const POS = SHAPE_LEN; // index of the 3 position numbers
export const VEC_LEN = SHAPE_LEN + 3; // 132

const WRIST = 0;
const MIDDLE_KNUCKLE = 9;

function pointsOf(hand) {
  if (Array.isArray(hand)) return hand;
  if (hand && Array.isArray(hand.points)) return hand.points;
  if (hand && Array.isArray(hand.landmarks)) return hand.landmarks;
  return null;
}

function xyz(p) {
  if (Array.isArray(p) || ArrayBuffer.isView(p)) return [p[0], p[1], p[2] || 0];
  return [p.x, p.y, p.z || 0];
}

function labelOf(hand) {
  const l = hand && !Array.isArray(hand) ? hand.label || hand.handedness || hand.categoryName : null;
  return l === 'Left' || l === 'Right' ? l : null;
}

// One raw hand -> {vec: Float32Array(63), wrist: [x,y,z], scale, mirror: boolean} or null.
function normaliseHand(hand) {
  const raw = pointsOf(hand);
  if (!raw || raw.length < POINTS) return null;
  const p = [];
  for (let i = 0; i < POINTS; i++) {
    const q = xyz(raw[i]);
    if (!Number.isFinite(q[0]) || !Number.isFinite(q[1]) || !Number.isFinite(q[2])) return null;
    p.push(q);
  }
  const w = p[WRIST];
  const m = p[MIDDLE_KNUCKLE];
  const scale = Math.hypot(m[0] - w[0], m[1] - w[1], m[2] - w[2]);
  if (!(scale > 1e-6)) return null;
  const mirror = labelOf(hand) === 'Left';
  const sx = mirror ? -1 : 1;
  const vec = new Float32Array(HAND_LEN);
  for (let i = 0; i < POINTS; i++) {
    vec[i * 3] = (sx * (p[i][0] - w[0])) / scale;
    vec[i * 3 + 1] = (p[i][1] - w[1]) / scale;
    vec[i * 3 + 2] = (p[i][2] - w[2]) / scale;
  }
  return { vec, wrist: w, scale, mirror };
}

function looksLikeSingleHand(hands) {
  const first = hands[0];
  if (first == null) return false;
  if (typeof first.x === 'number') return true; // [{x,y,z} x21]
  return Array.isArray(first) && typeof first[0] === 'number'; // [[x,y,z] x21]
}

// normalise(hands) -> Float32Array(132)
// hands: [] | [hand] | [hand, hand]; hand = {label: "Left"|"Right", points: [[x,y,z] x21 or {x,y,z} x21]}
// or a bare list of 21 points (treated as a Right hand). Left hands are mirrored so one template fits both.
export function normalise(hands) {
  const out = new Float32Array(VEC_LEN);
  if (!hands || !hands.length) return out;
  const list = looksLikeSingleHand(hands) ? [hands] : hands;
  const found = [];
  for (const h of list) {
    const n = normaliseHand(h);
    if (n) found.push({ ...n, label: labelOf(h) });
  }
  if (!found.length) return out;
  // Stable order: the Right-labelled hand first; ties by where the wrist sits in the picture.
  found.sort((a, b) => {
    const ra = a.label === 'Left' ? 1 : 0;
    const rb = b.label === 'Left' ? 1 : 0;
    return ra - rb || a.wrist[0] - b.wrist[0];
  });
  const a = found[0];
  out.set(a.vec, 0);
  const sx = a.mirror ? -1 : 1;
  out[POS] = sx * a.wrist[0];
  out[POS + 1] = a.wrist[1];
  out[POS + 2] = a.scale;
  if (found.length > 1) {
    const b = found[1];
    out.set(b.vec, HAND_LEN);
    out[HAND_LEN * 2] = (sx * (b.wrist[0] - a.wrist[0])) / a.scale;
    out[HAND_LEN * 2 + 1] = (b.wrist[1] - a.wrist[1]) / a.scale;
    out[HAND_LEN * 2 + 2] = (b.wrist[2] - a.wrist[2]) / a.scale;
  }
  return out;
}

function isFlat(x) {
  return ArrayBuffer.isView(x) || (Array.isArray(x) && typeof x[0] === 'number');
}

// Any frame -> vec. A frame is: a vec, a flat number list (63/126/129/132), a stored template frame (list of [x,y,z]
// points: 21 or 43 shape points, then one position point when known, so 22 or 44), a raw hands list, or null.
export function toVec(frame) {
  if (frame == null) return new Float32Array(VEC_LEN);
  if (isFlat(frame)) {
    if (frame.length === VEC_LEN && frame instanceof Float32Array) return frame;
    const out = new Float32Array(VEC_LEN);
    out.set(Array.from(frame).slice(0, VEC_LEN));
    return out;
  }
  if (!Array.isArray(frame) || !frame.length) return new Float32Array(VEC_LEN);
  const f0 = frame[0];
  if (Array.isArray(f0) && typeof f0[0] === 'number' && f0.length === 3) {
    // stored template frame: already normalised points, one [x,y,z] per point
    const out = new Float32Array(VEC_LEN);
    const withPos = frame.length === POINTS + 1 || frame.length === SHAPE_LEN / 3 + 1;
    const shape = withPos ? frame.length - 1 : Math.min(frame.length, SHAPE_LEN / 3);
    for (let i = 0; i < shape; i++) {
      out[i * 3] = frame[i][0];
      out[i * 3 + 1] = frame[i][1];
      out[i * 3 + 2] = frame[i][2];
    }
    if (withPos) {
      const q = frame[frame.length - 1];
      out[POS] = q[0];
      out[POS + 1] = q[1];
      out[POS + 2] = q[2];
    }
    return out;
  }
  return normalise(frame);
}

// vec -> list of [x,y,z] points for storing in templates.json (trailing empty hand dropped, 4 decimals):
// 21 (one hand) or 43 (two hands) shape points, then the position point when it is known (22 or 44 in all).
export function vecToPoints(vec) {
  const v = toVec(vec);
  const hands = handCount(v);
  const n = hands === 2 ? SHAPE_LEN / 3 : POINTS; // 43 or 21
  const pts = [];
  for (let i = 0; i < n; i++) {
    pts.push([round4(v[i * 3]), round4(v[i * 3 + 1]), round4(v[i * 3 + 2])]);
  }
  if (hands && v[POS + 2] > 0) pts.push([round4(v[POS]), round4(v[POS + 1]), round4(v[POS + 2])]);
  return pts;
}

function round4(x) {
  return Math.round(x * 1e4) / 1e4;
}

function blockHasHand(v, from, to) {
  for (let i = from; i < to; i++) if (v[i] !== 0) return true;
  return false;
}

// How many hands a vec holds: 0, 1 or 2.
export function handCount(vec) {
  const v = toVec(vec);
  return (blockHasHand(v, 0, HAND_LEN) ? 1 : 0) + (blockHasHand(v, HAND_LEN, HAND_LEN * 2) ? 1 : 0);
}

// Root-mean-square point distance between two vecs, in palm sizes, over the first `len` numbers.
// len 63 compares hand A only; len 129 compares both hands and their relative position. Never the picture position.
export function vecDistance(a, b, len = SHAPE_LEN) {
  let s = 0;
  for (let i = 0; i < len; i++) {
    const d = a[i] - b[i];
    s += d * d;
  }
  return Math.sqrt(s / (len / 3));
}
