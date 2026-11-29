// Cut the arm rising into the sign and dropping out of it off a reference take of a moving sign.
//
//   node eval/rest_pose.mjs eval/recordings/sanket-recordings-islrtc.json   (rewrites the file; old copy kept as .bak)
//
// Why: the ISLRTC clips start and end with the signer's hand low in the picture. handWindow() keeps every frame that
// has a hand, so each moving reference was mostly "hand comes up, hand goes down" (wrist height 2.5 -> -1.1 -> 2.2 palm
// sizes on Hello). A learner's live capture starts after the countdown with the hand already up, so it never matched
// that path, and up-then-down looks the same played backwards, so a reversed sign scored as close as the real one.
// Measured on Ishaan's 20 takes (p1): 0 of 20 "Got it" before this cut.
//
// Rule: the sign is the middle half of the take; its wrist height is the median there. A frame at either end is rest
// pose while its wrist sits more than REST_DROP palm sizes BELOW that height (or it has no hand). Leading and trailing
// rest frames are cut; at least KEEP frames' share of the take stays, so a sign that itself moves down is not eaten.
import { readFileSync, writeFileSync, copyFileSync, existsSync } from 'node:fs';
import { toVec, handCount, POS } from '../js/engine/normalise.js';

export const REST_DROP = 1.0;
export const KEEP = 0.5;

function median(xs) {
  const s = xs.slice().sort((a, b) => a - b);
  return s.length ? s[Math.floor(s.length / 2)] : NaN;
}

/** [from, to) of the frames to keep. frames: stored template frames (with the position point) or vecs. */
export function signRange(frames, drop = REST_DROP) {
  const vecs = frames.map((f) => toVec(f));
  const n = vecs.length;
  const known = (v) => handCount(v) > 0 && v[POS + 2] > 0;
  const core = vecs.slice(Math.floor(n / 4), Math.ceil((3 * n) / 4)).filter(known);
  if (core.length < 2) return [0, n];
  const y0 = median(core.map((v) => v[POS + 1]));
  const palm = median(core.map((v) => v[POS + 2]));
  const rest = (v) => !known(v) || (v[POS + 1] - y0) / palm > drop; // picture y grows downwards
  let from = 0;
  let to = n;
  while (from < n && rest(vecs[from])) from++;
  while (to > from && rest(vecs[to - 1])) to--;
  if (to - from < Math.ceil(n * KEEP)) return [0, n];
  return [from, to];
}

export function cutRestPose(frames, drop = REST_DROP) {
  const [from, to] = signRange(frames, drop);
  return frames.slice(from, to);
}

/** Recordings file -> same file with every moving sign's takes cut. Returns {signId: [before, after] frame counts}. */
export function cutFile(rec, movingIds) {
  const report = {};
  for (const t of rec.takes) {
    if (!movingIds.has(t.signId)) continue;
    const before = t.frames.length;
    t.frames = cutRestPose(t.frames);
    (report[t.signId] ||= []).push(`${before}->${t.frames.length}`);
  }
  return report;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const file = process.argv[2];
  if (!file || !existsSync(file)) throw new Error('usage: node eval/rest_pose.mjs <recordings.json>');
  const signs = JSON.parse(readFileSync(new URL('../js/data/signs.json', import.meta.url), 'utf8'));
  const list = Array.isArray(signs) ? signs : signs.signs;
  const moving = new Set(list.filter((s) => s.moving).map((s) => s.id));
  const rec = JSON.parse(readFileSync(file, 'utf8'));
  copyFileSync(file, `${file}.bak`);
  const report = cutFile(rec, moving);
  writeFileSync(file, `${JSON.stringify(rec)}\n`);
  for (const [id, r] of Object.entries(report)) console.log(id.padEnd(10), r.join(' '));
}
