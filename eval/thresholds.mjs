// Set the "Got it" and "Close" limits per sign from recordings, leaving one person out at a time.
//
//   node eval/thresholds.mjs sanket-recordings-p1.json sanket-recordings-p2.json ... [--no-write]
//
// For each person P: build templates from everyone else, then score each of P's takes with match.js's own distance
//   - against its own sign   -> the "genuine" distances (a stranger signing it correctly)
//   - against every other camera sign with examples -> the "impostor" distances
// Limits per sign (nobody types a number by hand):
//   got   = 90th percentile of the genuine distances (about 9 in 10 strangers reach "Got it"), but never above 0.9 x the
//           closest impostor, so a different sign cannot read as "Got it"
//   close = the larger of 1.3 x got and min(1.1 x the furthest genuine, the closest impostor)
// With one person only there is nobody to leave out, so one TAKE is left out at a time, the table says so, and the
// limits use the wider one-person rule (see SINGLE_SPREAD below).
// Everything in eval/recordings/*.json can be passed at once: node eval/thresholds.mjs eval/recordings/*.json
// Writes eval/thresholds.json (limits + the table numbers) and js/data/thresholds.json ({signId: {got, close}}).
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { matchStill, matchMoving, bandFor, DEFAULT_THRESHOLDS } from '../js/engine/match.js';
import { buildTemplates, mergeRecordings, defaultFiles, DEFAULT_SIGNS, MIN_SEEN } from './build_templates.mjs';

const here = (p) => fileURLToPath(new URL(p, import.meta.url));
export const OUT_EVAL = here('./thresholds.json');
export const OUT_APP = here('../js/data/thresholds.json');
export const MIN_GENUINE = 3; // fewer held-out takes than this and the sign keeps the engine's default limits

const round3 = (x) => Math.round(x * 1000) / 1000;
const up3 = (x) => Math.ceil(x * 1000 - 1e-9) / 1000; // limits round up, so a take at the limit still passes
function percentile(sorted, p) {
  if (!sorted.length) return NaN;
  const i = Math.min(sorted.length - 1, Math.max(0, Math.ceil(p * sorted.length) - 1));
  return sorted[i];
}

/** Distance of one take (raw stored frames) to one sign's templates, with match.js's own functions. */
function distance(frames, signId, ctx, byId) {
  const sign = byId[signId];
  const r = (sign && sign.moving ? matchMoving : matchStill)(frames, signId, ctx);
  return r.state === 'ok' ? r.dist : null;
}

/**
 * takes: [{person, signId, take, frames}], signs: signs.json rows.
 * Returns {mode: 'person' | 'take', rows: {signId: {genuine: [], impostor: [], takes, people, unseen}}}.
 */
export function leaveOneOut(takes, signs, minSeen = MIN_SEEN) {
  const byId = Object.fromEntries(signs.map((s) => [s.id, s]));
  const cameraIds = new Set(signs.filter((s) => s.check !== 'watch' && s.camera !== false).map((s) => s.id));
  const usable = takes.filter((t) => cameraIds.has(t.signId));
  const people = new Set(usable.map((t) => t.person));
  const mode = people.size >= 2 ? 'person' : 'take';
  const groupOf = (t) => (mode === 'person' ? t.person : `${t.person}#${t.signId}#${t.take}`);
  const groups = [...new Set(usable.map(groupOf))];
  const rows = {};
  const row = (id) => (rows[id] ||= { genuine: [], impostor: [], takes: 0, people: new Set(), unseen: 0 });
  for (const t of usable) {
    const r = row(t.signId);
    r.takes += 1;
    r.people.add(t.person);
  }
  for (const g of groups) {
    const held = usable.filter((t) => groupOf(t) === g);
    const templates = buildTemplates(usable.filter((t) => groupOf(t) !== g), signs, minSeen);
    const ctx = { templates, thresholds: {}, signs };
    for (const t of held) {
      for (const id of Object.keys(templates)) {
        const d = distance(t.frames, id, ctx, byId);
        if (id === t.signId) {
          if (d == null) row(t.signId).unseen += 1;
          else row(t.signId).genuine.push(d);
        } else if (d != null) {
          row(id).impostor.push(d);
        }
      }
    }
  }
  return { mode, rows };
}

// One person only (mode "take"): the held-out take comes from the same person, same clip, so its distance says how
// steady that one signer is, not how far a stranger is. A stranger's hand, camera angle and speed differ more, so the
// spread is multiplied, never below the engine default, and kept well under the closest other sign:
//   got   = min( max(SINGLE_SPREAD x p90 of the genuine distances, DEFAULT got), SINGLE_CAP x closest impostor, SINGLE_MAX )
//   close = max(1.3 x got, min(2 x got, closest impostor))
// As soon as two people are in the recordings the leave-one-person-out rule below is used instead.
export const SINGLE_SPREAD = 3;
export const SINGLE_CAP = 0.6;
export const SINGLE_MAX = 0.3; // and never over this: 0.3 palm sizes apart is already a different hand shape

/** Distances -> limits for one sign, or null when too few held-out takes. `single`: only one person recorded. */
export function limitsFor(genuine, impostor, { single = false } = {}) {
  if (genuine.length < MIN_GENUINE) return null;
  const g = genuine.slice().sort((a, b) => a - b);
  const imp = impostor.slice().sort((a, b) => a - b);
  const impMin = imp.length ? imp[0] : Infinity;
  if (single) {
    const got = Math.min(Math.max(SINGLE_SPREAD * percentile(g, 0.9), DEFAULT_THRESHOLDS.got), SINGLE_CAP * impMin, SINGLE_MAX);
    const close = Math.max(got * 1.3, Math.min(got * 2, impMin));
    return { got: up3(got), close: up3(close), impostorMin: Number.isFinite(impMin) ? round3(impMin) : null };
  }
  let got = percentile(g, 0.9);
  if (got > impMin * 0.9) got = impMin * 0.9;
  const close = Math.max(got * 1.3, Math.min(g[g.length - 1] * 1.1, impMin));
  return { got: up3(got), close: up3(close), impostorMin: Number.isFinite(impMin) ? round3(impMin) : null };
}

export function compute(takes, signs, minSeen = MIN_SEEN) {
  const { mode, rows } = leaveOneOut(takes, signs, minSeen);
  const out = {};
  for (const id of Object.keys(rows).sort()) {
    const r = rows[id];
    const lim = limitsFor(r.genuine, r.impostor, { single: mode === 'take' });
    const counts = { got: 0, close: 0, again: 0 };
    const use = lim || DEFAULT_THRESHOLDS;
    for (const d of r.genuine) counts[bandFor(d, use)] += 1;
    out[id] = {
      ...(lim ? { got: lim.got, close: lim.close } : { got: null, close: null }),
      impostorMin: lim ? lim.impostorMin : null,
      takes: r.takes, people: r.people.size, heldOut: r.genuine.length, unseen: r.unseen,
      heldOutGot: counts.got, heldOutClose: counts.close, heldOutAgain: counts.again,
      defaults: !lim,
    };
  }
  return { mode, signs: out };
}

export function table(result) {
  const head = ['sign', 'takes', 'people', 'held out', 'got', 'close', 'again', 'unseen', 'got<=', 'close<=', 'closest other'];
  const body = Object.entries(result.signs).map(([id, r]) => [id, r.takes, r.people, r.heldOut, r.heldOutGot, r.heldOutClose,
    r.heldOutAgain, r.unseen, r.got ?? 'default', r.close ?? 'default', r.impostorMin ?? '-'].map(String));
  const all = [head, ...body];
  const w = head.map((_, i) => Math.max(...all.map((row) => row[i].length)));
  const line = (row) => row.map((c, i) => (i === 0 ? c.padEnd(w[i]) : c.padStart(w[i]))).join('  ');
  return [line(head), line(w.map((n) => '-'.repeat(n))), ...body.map(line)].join('\n');
}

export function run(argv, log = console.log) {
  const files = [];
  const o = { signs: DEFAULT_SIGNS, evalOut: OUT_EVAL, appOut: OUT_APP, write: true, dir: undefined };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--no-write') o.write = false;
    else if (argv[i] === '--recordings-dir') o.dir = argv[++i];
    else if (argv[i] === '--signs') o.signs = argv[++i];
    else if (argv[i] === '--eval-out') o.evalOut = argv[++i];
    else if (argv[i] === '--app-out') o.appOut = argv[++i];
    else files.push(argv[i]);
  }
  if (!files.length) files.push(...defaultFiles(o.dir)); // no file named: everything in eval/recordings/
  if (!files.length) throw new Error('usage: node eval/thresholds.mjs [<recordings.json>...] [--no-write] (no file: everything in eval/recordings/)');
  const takes = mergeRecordings(files.map((f) => JSON.parse(readFileSync(f, 'utf8'))));
  const signs = JSON.parse(readFileSync(o.signs, 'utf8'));
  const result = compute(takes, signs);
  log(`read ${takes.length} takes from ${files.length} files; leave-one-${result.mode}-out`);
  if (result.mode === 'take') log(`NOTE: only one person recorded, so one take at a time is left out and the limits use the one-person rule (${SINGLE_SPREAD} x the spread, under ${SINGLE_CAP} x the closest other sign). Strangers will score worse than this table. Add p1 to p3 recordings to eval/recordings/ and run again.`);
  log(table(result));
  const set = Object.entries(result.signs).filter(([, r]) => !r.defaults);
  log(`${set.length} of ${Object.keys(result.signs).length} signs got limits; the rest keep the default (got ${DEFAULT_THRESHOLDS.got}, close ${DEFAULT_THRESHOLDS.close}).`);
  if (o.write) {
    writeFileSync(o.evalOut, `${JSON.stringify(Object.fromEntries(Object.entries(result.signs).map(([id, r]) => [id, { ...r, mode: result.mode }])), null, 1)}\n`);
    writeFileSync(o.appOut, `${JSON.stringify(Object.fromEntries(set.map(([id, r]) => [id, { got: r.got, close: r.close }])))}\n`);
    log(`wrote ${o.evalOut} and ${o.appOut}`);
  }
  return result;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  try {
    run(process.argv.slice(2));
  } catch (e) {
    console.error(e.message);
    process.exit(1);
  }
}
