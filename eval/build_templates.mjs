// Recordings -> js/data/templates.json (the shape js/engine/match.js reads).
//
//   node eval/build_templates.mjs sanket-recordings-p1.json sanket-recordings-p2.json ... [--out js/data/templates.json]
//
// Input: one or more files from the record page, {person, takes: [{signId, take, frames, seen}]}. The same person label in
// two files is the same person (p1 recorded some signs on a laptop and some on a phone). A repeated (person, signId, take)
// keeps the later file.
// Output: {signId: [{person, frames: [[ [x,y,z] x21 (or x43) ]]}]}, one recording per good take, no video, no names.
//   still sign  -> 1 frame: the steadiest one (the frame closest to all the others in that take)
//   moving sign -> up to 30 frames: the frames with hands, resampled evenly
// A take is dropped when fewer than half its frames hold the hands the sign needs (the camera did not see them).
import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { toVec, handCount, vecDistance, vecToPoints, HAND_LEN, SHAPE_LEN } from '../js/engine/normalise.js';
import { resample, DTW_FRAMES } from '../js/engine/dtw.js';

export const MIN_SEEN = 0.5;
const here = (p) => fileURLToPath(new URL(p, import.meta.url));
export const DEFAULT_SIGNS = here('../js/data/signs.json');
export const DEFAULT_OUT = here('../js/data/templates.json');
export const RECORDINGS_DIR = here('./recordings/');

/** With no file named, every eval/recordings/*.json (the ISLRTC signer's file and any p1..p6 file dropped there). */
export function defaultFiles(dir = RECORDINGS_DIR) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((f) => /^sanket-recordings-.+\.json$/.test(f)).sort().map((f) => join(dir, f));
}

/** Merge recordings files into a flat list of takes: [{person, signId, take, frames}]. */
export function mergeRecordings(files) {
  const byKey = new Map();
  for (const f of files) {
    if (!f || typeof f.person !== 'string' || !Array.isArray(f.takes)) throw new Error('not a recordings file: needs {person, takes: []}');
    for (const t of f.takes) {
      if (!t || typeof t.signId !== 'string' || !Array.isArray(t.frames)) continue;
      byKey.set(`${f.person}|${t.signId}|${t.take}`, { person: f.person, signId: t.signId, take: t.take, frames: t.frames });
    }
  }
  return [...byKey.values()];
}

/** Share of frames that hold at least `need` hands. */
export function share(frames, need) {
  if (!frames.length) return 0;
  return frames.filter((f) => handCount(toVec(f)) >= need).length / frames.length;
}

/** One take -> the recording stored for it, or null when the camera did not see the hands. */
export function reduceTake(frames, sign, minSeen = MIN_SEEN) {
  const need = sign.hands === 2 ? 2 : 1;
  const len = need === 2 ? SHAPE_LEN : HAND_LEN;
  if (share(frames, need) < minSeen) return null;
  const vecs = frames.map((f) => toVec(f)).filter((v) => handCount(v) === need);
  if (!vecs.length) return null;
  if (sign.moving) {
    if (vecs.length < 4) return null;
    return resample(vecs, Math.min(DTW_FRAMES, vecs.length)).map((v) => vecToPoints(v));
  }
  let best = vecs[0];
  let bestSum = Infinity;
  for (const a of vecs) {
    let sum = 0;
    for (const b of vecs) sum += vecDistance(a, b, len);
    if (sum < bestSum) { bestSum = sum; best = a; }
  }
  return [vecToPoints(best)];
}

/** takes + sign rows -> {signId: [{person, frames}]}. Takes of unknown or watch-only signs are skipped. */
export function buildTemplates(takes, signs, minSeen = MIN_SEEN) {
  const byId = Object.fromEntries(signs.map((s) => [s.id, s]));
  const out = {};
  for (const t of takes) {
    const sign = byId[t.signId];
    if (!sign || sign.check === 'watch' || sign.camera === false) continue;
    const frames = reduceTake(t.frames, sign, minSeen);
    if (!frames) continue;
    (out[t.signId] ||= []).push({ person: t.person, frames });
  }
  return Object.fromEntries(Object.keys(out).sort().map((k) => [k, out[k]]));
}

export function summary(takes, templates) {
  const rows = [];
  for (const id of Object.keys(templates)) {
    const people = new Set(templates[id].map((r) => r.person));
    const read = takes.filter((t) => t.signId === id).length;
    rows.push({ signId: id, read, kept: templates[id].length, people: people.size });
  }
  return rows;
}

function parseArgs(argv) {
  const files = [];
  const o = { out: DEFAULT_OUT, signs: DEFAULT_SIGNS, minSeen: MIN_SEEN };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--out') o.out = argv[++i];
    else if (argv[i] === '--signs') o.signs = argv[++i];
    else if (argv[i] === '--min-seen') o.minSeen = Number(argv[++i]);
    else files.push(argv[i]);
  }
  return { files, ...o };
}

export function run(argv, log = console.log) {
  const parsed = parseArgs(argv);
  const { out, signs, minSeen } = parsed;
  const files = parsed.files.length ? parsed.files : defaultFiles();
  if (!files.length) throw new Error('usage: node eval/build_templates.mjs [<recordings.json>...] [--out templates.json] [--signs signs.json] (no file: everything in eval/recordings/)');
  const takes = mergeRecordings(files.map((f) => JSON.parse(readFileSync(f, 'utf8'))));
  const rows = JSON.parse(readFileSync(signs, 'utf8'));
  const templates = buildTemplates(takes, rows, minSeen);
  writeFileSync(out, `${JSON.stringify(templates)}\n`);
  const sum = summary(takes, templates);
  log(`read ${takes.length} takes from ${files.length} files; kept ${sum.reduce((n, r) => n + r.kept, 0)} recordings for ${sum.length} signs -> ${out}`);
  for (const r of sum) log(`  ${r.signId.padEnd(10)} takes read ${String(r.read).padStart(3)}  kept ${String(r.kept).padStart(3)}  people ${r.people}`);
  return { takes, templates, summary: sum };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  try {
    run(process.argv.slice(2));
  } catch (e) {
    console.error(e.message);
    process.exit(1);
  }
}
