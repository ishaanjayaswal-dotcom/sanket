// "Close" feedback: which finger is furthest from the example, in plain words.
import { toVec, HAND_LEN } from './normalise.js';

export const FINGERS = ['thumb', 'index', 'middle', 'ring', 'pinky'];
// Landmark numbers of each finger (MediaPipe hand: 0 wrist, then 4 points per finger).
const FIRST = { thumb: 1, index: 5, middle: 9, ring: 13, pinky: 17 };

function groupError(a, b, base, finger) {
  const first = FIRST[finger];
  let s = 0;
  for (let k = first; k < first + 4; k++) {
    const o = base + k * 3;
    s += Math.hypot(a[o] - b[o], a[o + 1] - b[o + 1], a[o + 2] - b[o + 2]);
  }
  return s / 4;
}

function reach(v, base, finger) {
  const o = base + (FIRST[finger] + 3) * 3; // fingertip, measured from the wrist at 0,0,0
  return Math.hypot(v[o], v[o + 1], v[o + 2]);
}

// fingerErrors(live, example) -> [{hand: 0|1, finger, error}] for every finger of every hand in the example.
export function fingerErrors(live, example) {
  const a = toVec(live);
  const b = toVec(example);
  const rows = [];
  const hands = b.subarray(HAND_LEN, HAND_LEN * 2).some((x) => x !== 0) ? 2 : 1;
  for (let h = 0; h < hands; h++) {
    for (const finger of FINGERS) {
      rows.push({ hand: h, finger, error: groupError(a, b, h * HAND_LEN, finger) });
    }
  }
  return rows;
}

// worstFinger(live, example) -> {hand, finger, error, text}
export function worstFinger(live, example) {
  const rows = fingerErrors(live, example);
  let worst = rows[0];
  for (const r of rows) if (r.error > worst.error) worst = r;
  return { ...worst, text: tipText(live, example, worst) };
}

// One short sentence, e.g. "Bend your index finger more".
export function tipText(live, example, { hand, finger }) {
  const a = toVec(live);
  const b = toVec(example);
  const base = hand * HAND_LEN;
  const diff = reach(a, base, finger) - reach(b, base, finger);
  const who = finger === 'thumb' ? 'thumb' : `${finger} finger`;
  const name = hand === 1 ? `your other hand's ${who}` : `your ${who}`;
  if (diff > 0.12) return `Bend ${name} more`;
  if (diff < -0.12) return `Straighten ${name} a little`;
  return `Check where ${name} points`;
}
