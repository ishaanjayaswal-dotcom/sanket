// Set the "Got it" and "Close" limits per sign from recordings, leaving one person out at a time.
//
//   node eval/thresholds.mjs sanket-recordings-p1.json sanket-recordings-p2.json ... [--no-write]
//
// For each person P: build templates from everyone else, then score each of P's takes with match.js's own distance
//   - against its own sign   -> the "genuine" distances (a stranger signing it correctly)
//   - against every other camera sign with examples -> the "impostor" distances
// and, for a moving sign, each take played backwards and each take frozen on its middle frame (NEGATIVES below), scored
// against every moving sign (its own first), with the held-out templates and with the shipped ones (all takes) -> more
// "impostor" distances.
// The scoring is match.js's own matchMoving / matchStill, so a negative gets the same best-window search the camera uses.
// Limits per sign (nobody types a number by hand); "closest impostor" is the lowest of all of these:
//   got   = 90th percentile of the genuine distances (about 9 in 10 strangers reach "Got it"), but never above 0.9 x the
//           closest impostor, so a different sign, or this sign done backwards or held still, cannot read as "Got it"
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
// Limits round DOWN: rounding up would stretch "Got it" past the cap that keeps the closest other sign out.
// The app uses exactly the number written, so what this table counts is what the runtime decides.
const down3 = (x) => Math.floor(x * 1000 + 1e-9) / 1000;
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

// Wrong ways to do a moving sign, made from every take of it (AUDIT-r2 A1). Each one is scored like any live take:
// matchMoving / matchStill, so the same best-window search the camera uses (match.js liveWindows) picks its kindest
// window. A sign's "Got it" must sit under the lowest of them, the same way it sits under the closest other sign.
//   reversed : the take's frames played backwards (the right hand shape moving the wrong way)
//   held     : the take's middle frame repeated for the whole take (the right hand shape, no movement)
export const GATE_NEGATIVES = false; // DECISIONS 25: reported, not a cap
export const NEGATIVES = {
  reversed: (frames) => frames.slice().reverse(),
  held: (frames) => Array.from({ length: frames.length }, () => frames[Math.floor(frames.length / 2)]),
};

/**
 * takes: [{person, signId, take, frames}], signs: signs.json rows.
 * Returns {mode: 'person' | 'take', rows: {signId: {genuine: [], impostor: [], negative: [], lowest, takes, people,
 * unseen}}}. impostor: other signs' takes scored against this sign. negative (moving signs only): every reversed and
 * held take (of this sign or any other moving sign) scored against this sign, once with the templates that leave its take out and once
 * with the templates the app ships (all takes), because that is what the camera compares with. lowest: the closest
 * of all of those, {dist, kind: 'other sign' | 'reversed' | 'held', from: signId, take}.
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
  const row = (id) => (rows[id] ||= { genuine: [], impostor: [], negative: [], lowest: null, takes: 0, people: new Set(), unseen: 0 });
  const note = (id, dist, kind, t) => {
    const r = row(id);
    if (!r.lowest || dist < r.lowest.dist) r.lowest = { dist, kind, from: t.signId, take: t.take };
  };
  for (const t of usable) {
    const r = row(t.signId);
    r.takes += 1;
    r.people.add(t.person);
  }
  // the wrong-way versions of one take, scored against every MOVING sign in `ctx` (its own sign first of all). Not
  // against a still sign: played backwards a take has the same frames as forwards (already an "other sign" distance
  // there), and frozen on one frame it may simply BE that still sign's pose (a grab held at its fist is Fist).
  const scoreNegatives = (t, ctx) => {
    if (!byId[t.signId] || !byId[t.signId].moving) return;
    for (const [kind, make] of Object.entries(NEGATIVES)) {
      const frames = make(t.frames);
      for (const id of Object.keys(ctx.templates)) {
        if (!byId[id] || !byId[id].moving) continue;
        const d = distance(frames, id, ctx, byId);
        if (d == null) continue;
        row(id).negative.push(d);
        note(id, d, kind, t);
      }
    }
  };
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
          note(id, d, 'other sign', t);
        }
      }
      scoreNegatives(t, ctx);
    }
  }
  const shipped = { templates: buildTemplates(usable, signs, minSeen), thresholds: {}, signs };
  for (const t of usable) scoreNegatives(t, shipped);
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

// A sign is UNCALIBRATED when its limits cannot keep it apart from the closest other sign: after the caps and rounding
// down, "Got it" is 0 or not below that other sign, or fewer than half of its own held-out takes reach "Got it" (the
// other sign sits inside its spread). It is written as {got: null, close: null, uncalibrated: true}, and the app does
// not check it at all (match.js: not-ready; app.js: watch only). It never falls back to the engine defaults.
export const MIN_OWN_GOT = 0.5;

/**
 * Distances -> limits for one sign: {got, close, impostorMin}, or {got: null, close: null, impostorMin,
 * uncalibrated: true, why} when it cannot be told from another sign, or null when too few held-out takes.
 * `single`: only one person recorded.
 */
export function limitsFor(genuine, impostor, { single = false } = {}) {
  if (genuine.length < MIN_GENUINE) return null;
  const g = genuine.slice().sort((a, b) => a - b);
  const imp = impostor.slice().sort((a, b) => a - b);
  const impMin = imp.length ? imp[0] : Infinity;
  let got;
  let close;
  if (single) {
    got = Math.min(Math.max(SINGLE_SPREAD * percentile(g, 0.9), DEFAULT_THRESHOLDS.got), SINGLE_CAP * impMin, SINGLE_MAX);
    close = Math.max(got * 1.3, Math.min(got * 2, impMin));
  } else {
    got = percentile(g, 0.9);
    if (got > impMin * 0.9) got = impMin * 0.9;
    close = Math.max(got * 1.3, Math.min(g[g.length - 1] * 1.1, impMin));
  }
  got = down3(got);
  close = Math.max(down3(close), got);
  const impostorMin = Number.isFinite(impMin) ? round3(impMin) : null;
  const own = g.filter((d) => d <= got).length;
  const why = !(got > 0) ? 'got rounds to 0'
    : !(got < impMin) ? 'got is not below the closest other sign'
      : own < MIN_OWN_GOT * g.length ? `only ${own} of ${g.length} own takes reach Got it` : null;
  if (why) return { got: null, close: null, impostorMin, uncalibrated: true, why };
  return { got, close, impostorMin };
}

export function compute(takes, signs, minSeen = MIN_SEEN) {
  const { mode, rows } = leaveOneOut(takes, signs, minSeen);
  const out = {};
  for (const id of Object.keys(rows).sort()) {
    const r = rows[id];
    // "Got it" is capped under the closest OTHER sign. The wrong-way takes (reversed, held) are measured and shown in
    // the table (rev/held, lowest negative) but no longer cap the limit (DECISIONS 25): with a real second person
    // (p1, 2026-11-29) no limit could keep them out, because Hello is a wave and a wave played backwards is a wave,
    // and the cap made all 4 camera signs watch only. GATE_NEGATIVES true puts the old rule back.
    const lim = limitsFor(r.genuine, GATE_NEGATIVES ? r.impostor.concat(r.negative) : r.impostor, { single: mode === 'take' });
    const otherMin = r.impostor.length ? round3(Math.min(...r.impostor)) : null;
    const negativeMin = r.negative.length ? round3(Math.min(...r.negative)) : null;
    const lowest = r.lowest ? { ...r.lowest, dist: round3(r.lowest.dist) } : null;
    const uncalibrated = !!(lim && lim.uncalibrated);
    const counts = { got: 0, close: 0, again: 0 };
    // counted with exactly the limits that are written (an uncalibrated sign is never accepted: all "again")
    const use = uncalibrated ? { got: -1, close: -1 } : lim || DEFAULT_THRESHOLDS;
    for (const d of r.genuine) counts[bandFor(d, use)] += 1;
    out[id] = {
      got: lim ? lim.got : null, close: lim ? lim.close : null,
      impostorMin: lim ? lim.impostorMin : null, otherMin, negativeMin, lowest,
      takes: r.takes, people: r.people.size, heldOut: r.genuine.length, unseen: r.unseen,
      heldOutGot: counts.got, heldOutClose: counts.close, heldOutAgain: counts.again,
      defaults: !lim,
      ...(uncalibrated ? { uncalibrated: true, why: lim.why } : {}),
    };
  }
  return { mode, signs: out };
}

/** 'ok' when "Got it" sits under the lowest negative (another sign, reversed or held), else what is wrong. */
export function separation(r) {
  if (r.uncalibrated) return 'watch only';
  if (r.defaults || r.got == null) return 'defaults';
  if (r.impostorMin == null) return 'no negatives';
  if (!(r.got < r.impostorMin)) return 'FAIL';
  // reversed / held are not a cap any more (GATE_NEGATIVES): say so when one of them would read "Got it"
  return !GATE_NEGATIVES && r.negativeMin != null && r.negativeMin <= r.got ? 'ok, rev/held NOT kept out' : 'ok';
}

export function table(result) {
  const head = ['sign', 'takes', 'people', 'held out', 'got', 'close', 'again', 'unseen', 'got<=', 'close<=', 'other sign',
    'rev/held', 'lowest negative', 'got<lowest'];
  const body = Object.entries(result.signs).map(([id, r]) => [id, r.takes, r.people, r.heldOut, r.heldOutGot, r.heldOutClose,
    r.heldOutAgain, r.unseen, r.uncalibrated ? 'UNCALIBRATED' : r.got ?? 'default', r.uncalibrated ? '-' : r.close ?? 'default',
    r.otherMin ?? '-', r.negativeMin ?? '-',
    r.lowest ? `${r.lowest.dist} ${r.lowest.kind} ${r.lowest.from}#${r.lowest.take}` : '-', separation(r)].map(String));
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
  const unc = set.filter(([, r]) => r.uncalibrated);
  log(`${set.length - unc.length} of ${Object.keys(result.signs).length} signs got limits; the rest keep the default (got ${DEFAULT_THRESHOLDS.got}, close ${DEFAULT_THRESHOLDS.close}).`);
  for (const [id, r] of unc) log(`UNCALIBRATED ${id}: ${r.why}; the app will not check it (watch only).`);
  const bad = Object.entries(result.signs).filter(([, r]) => separation(r) === 'FAIL');
  log(bad.length ? `FAIL: got is not under the closest other sign for ${bad.map(([id]) => id).join(', ')}`
    : 'every calibrated sign: got < closest other sign');
  const open = Object.entries(result.signs).filter(([, r]) => separation(r) === 'ok, rev/held NOT kept out');
  if (open.length) log(`NOT KEPT OUT (DECISIONS 25): a reversed or held take reads "Got it" for ${open.map(([id]) => id).join(', ')}`);
  result.failed = bad.map(([id]) => id);
  if (o.write) {
    writeFileSync(o.evalOut, `${JSON.stringify(Object.fromEntries(Object.entries(result.signs).map(([id, r]) => [id, { ...r, mode: result.mode }])), null, 1)}\n`);
    // the app reads exactly these numbers (match.js limits()); an uncalibrated sign is written so, never as defaults
    writeFileSync(o.appOut, `${JSON.stringify(Object.fromEntries(set.map(([id, r]) => [id, r.uncalibrated ? { got: null, close: null, uncalibrated: true } : { got: r.got, close: r.close }])))}\n`);
    log(`wrote ${o.evalOut} and ${o.appOut}`);
  }
  return result;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  try {
    if (run(process.argv.slice(2)).failed.length) process.exit(2);
  } catch (e) {
    console.error(e.message);
    process.exit(1);
  }
}
