// Tests for eval/build_templates.mjs and eval/thresholds.mjs on synthetic recordings (tests/fixtures/points.json).
// Recordings have the record page's shape: {person, takes: [{signId, take, frames, seen}]}.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { normalise, vecToPoints, handCount, toVec } from '../js/engine/normalise.js';
import { matchStill, matchMoving } from '../js/engine/match.js';
import { buildTemplates, mergeRecordings, reduceTake, run as runBuild } from '../eval/build_templates.mjs';
import { compute, limitsFor, leaveOneOut, NEGATIVES, GATE_NEGATIVES, separation, run as runThresholds } from '../eval/thresholds.mjs';

const fx = JSON.parse(readFileSync(new URL('./fixtures/points.json', import.meta.url)));
const H = fx.hands;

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
const noisy = (pts, seed, sigma = 0.006) => {
  const r = rng(seed);
  const g = () => (r() + r() + r() - 1.5) * 2 * sigma;
  return pts.map(([x, y, z]) => [x + g(), y + g(), z + g()]);
};
const right = (pts) => ({ label: 'Right', points: pts });
const stored = (pts, seed, sigma) => vecToPoints(normalise([right(noisy(pts, seed, sigma))]));
const EMPTY = vecToPoints(normalise([]));

// one take as the record page saves it: 30 frames, the first 6 with no hand yet (raising the hand)
function stillTake(pts, seed) {
  const frames = Array.from({ length: 30 }, (_, i) => (i < 6 ? EMPTY : stored(pts, seed + i)));
  return frames;
}
function movingTake(seq, seed) {
  return seq.map((f, i) => stored(f, seed + i, 0.004));
}

const signs = [
  { id: 'flat', hands: 1, moving: false, camera: true, check: 'camera' },
  { id: 'fist', hands: 1, moving: false, camera: true, check: 'camera' },
  { id: 'point', hands: 1, moving: false, camera: true, check: 'camera' },
  { id: 'grab', hands: 1, moving: true, camera: true, check: 'camera' },
  { id: 'ripple', hands: 1, moving: true, camera: true, check: 'camera' },
  { id: 'teacher', hands: 2, moving: true, camera: false, check: 'watch' },
];
const SOURCES = { flat: H.flat, fist: H.fist, point: H.point };
// The recorded moving signs. fx.moving.grab is open -> closed -> open, an exact palindrome (frame i equals frame n-1-i),
// so played backwards it IS the sign and calibration must refuse it (AUDIT-r2 A1, tested below). The recordings use its
// one-way half, open -> closed (frames 0 to 14), which a backwards take does not match. (With that half the still signs'
// and ripple's tables are exactly what the whole grab gave them: fist .233, flat .517, point .383, ripple .244.)
const MOVING = { grab: fx.moving.grab.slice(0, 15), ripple: fx.moving.ripple };

function recordings(people = ['p1', 'p2', 'p3'], takes = 5) {
  return people.map((person, pi) => ({
    person,
    takes: [
      ...Object.entries(SOURCES).flatMap(([signId, pts], si) => Array.from({ length: takes }, (_, k) => ({
        signId, take: k + 1, seen: 0.8, frames: stillTake(pts, 1000 * (si + 1) + pi * 100 + k * 7),
      }))),
      ...Object.entries(MOVING).flatMap(([signId, seq], si) => Array.from({ length: takes }, (_, k) => ({
        signId, take: k + 1, seen: 1, frames: movingTake(seq, 5000 * (si + 1) + pi * 100 + k * 13),
      }))),
    ],
  }));
}

test('mergeRecordings: same person in two files is one person, a repeated take keeps the later file', () => {
  const a = { person: 'p1', takes: [{ signId: 'flat', take: 1, frames: [[]] }, { signId: 'flat', take: 2, frames: [[]] }] };
  const b = { person: 'p1', takes: [{ signId: 'flat', take: 2, frames: [[1]] }, { signId: 'fist', take: 1, frames: [[]] }] };
  const m = mergeRecordings([a, b]);
  assert.equal(m.length, 3);
  assert.deepEqual(m.find((t) => t.signId === 'flat' && t.take === 2).frames, [[1]]);
  assert.throws(() => mergeRecordings([{ takes: [] }]), /recordings file/);
});

test('reduceTake: a still take keeps its steadiest frame, a take with hands in under half the frames is dropped', () => {
  const kept = reduceTake(stillTake(H.flat, 1), signs[0]);
  assert.equal(kept.length, 1);
  assert.equal(handCount(toVec(kept[0])), 1);
  const mostlyEmpty = Array.from({ length: 30 }, (_, i) => (i < 20 ? EMPTY : stored(H.flat, i)));
  assert.equal(reduceTake(mostlyEmpty, signs[0]), null);
  assert.equal(reduceTake([], signs[0]), null);
});

test('reduceTake: a moving take keeps up to 30 frames with hands; too short a movement is dropped', () => {
  const kept = reduceTake(movingTake(fx.moving.grab, 1), signs[3]);
  assert.equal(kept.length, 30);
  assert.equal(reduceTake(movingTake(fx.moving.grab, 1).slice(0, 3), signs[3]), null);
});

test('buildTemplates: the shape match.js reads, watch-only and unknown signs skipped, no names', () => {
  const takes = mergeRecordings(recordings());
  takes.push({ person: 'p1', signId: 'teacher', take: 1, frames: movingTake(fx.moving.grab, 9) });
  takes.push({ person: 'p1', signId: 'zebra', take: 1, frames: movingTake(fx.moving.grab, 9) });
  const t = buildTemplates(takes, signs);
  assert.deepEqual(Object.keys(t), ['flat', 'fist', 'grab', 'point', 'ripple'].sort());
  assert.equal(t.flat.length, 15); // 3 people x 5 takes
  assert.deepEqual(Object.keys(t.flat[0]).sort(), ['frames', 'person']);
  assert.match(t.flat[0].person, /^p\d$/);
  // and match.js accepts them: a fresh flat hand is "got", a fist is not
  const ctx = { templates: t, thresholds: {}, signs };
  assert.equal(matchStill(stillTake(H.flat, 777), 'flat', ctx).band, 'got');
  assert.notEqual(matchStill(stillTake(H.fist, 778), 'flat', ctx).band, 'got');
  assert.equal(matchMoving(movingTake(MOVING.grab, 779), 'grab', ctx).band, 'got');
});

// ---------- AUDIT-r2 A1: a sign done backwards or held still never reads "Got it" ----------
test('A1: "Got it" sits under every reversed and held take of each moving sign, scored with the runtime search', () => {
  const takes = mergeRecordings(recordings());
  const res = compute(takes, signs);
  for (const id of ['grab', 'ripple']) {
    const r = res.signs[id];
    assert.ok(r.got > 0, `${id}: ${JSON.stringify(r)}`);
    assert.ok(r.negativeMin != null, `${id} has no reversed/held negatives`);
    assert.ok(r.got < r.negativeMin, `${id}: got ${r.got} is not under the lowest reversed/held ${r.negativeMin}`);
    assert.ok(r.got < r.impostorMin, id);
  }
  // and the shipped templates agree: no backwards or frozen take of the recordings reads Got it
  const ctx = { templates: buildTemplates(takes, signs), thresholds: Object.fromEntries(Object.entries(res.signs).map(([id, r]) => [id, { got: r.got, close: r.close }])), signs };
  for (const t of takes.filter((x) => x.signId === 'grab' || x.signId === 'ripple')) {
    for (const make of Object.values(NEGATIVES)) assert.notEqual(matchMoving(make(t.frames), t.signId, ctx).band, 'got', `${t.signId} ${t.person}#${t.take}`);
  }
});

test('DECISIONS 25: a palindrome sign gets limits, and the table says reversed is NOT kept out', { skip: GATE_NEGATIVES ? 'old rule on' : false }, () => {
  const rec = recordings();
  rec.forEach((f, pi) => {
    for (const t of f.takes) if (t.signId === 'grab') t.frames = movingTake(fx.moving.grab, 5000 + pi * 100 + t.take * 13);
  });
  const res = compute(mergeRecordings(rec), signs);
  assert.ok(res.signs.grab.got > 0, JSON.stringify(res.signs.grab));
  assert.equal(res.signs.grab.lowest.kind, 'reversed');
  assert.equal(separation(res.signs.grab), 'ok, rev/held NOT kept out');
});

test('A1: a sign that is the same played backwards (a palindrome) cannot be calibrated, and says why', { skip: GATE_NEGATIVES ? false : 'DECISIONS 25: reversed / held no longer cap Got it' }, () => {
  const rec = recordings();
  rec.forEach((f, pi) => {
    for (const t of f.takes) if (t.signId === 'grab') t.frames = movingTake(fx.moving.grab, 5000 + pi * 100 + t.take * 13);
  });
  const res = compute(mergeRecordings(rec), signs);
  assert.equal(res.signs.grab.uncalibrated, true, JSON.stringify(res.signs.grab));
  assert.equal(res.signs.grab.got, null);
  assert.equal(res.signs.grab.lowest.kind, 'reversed');
  assert.ok(res.signs.ripple.got > 0, 'the other moving sign is unaffected');
});

test('A1: the held-out table scores negatives against moving signs only (a frozen grab may be the Fist pose)', () => {
  const { rows } = leaveOneOut(mergeRecordings(recordings()), signs);
  for (const id of ['flat', 'fist', 'point']) assert.deepEqual(rows[id].negative, [], id);
  assert.ok(rows.grab.negative.length > 0 && rows.ripple.negative.length > 0);
});

test('limitsFor: 90th percentile of genuine, capped under the closest other sign, close above got', () => {
  const genuine = [0.05, 0.06, 0.07, 0.08, 0.09, 0.1, 0.11, 0.12, 0.13, 0.5];
  const l = limitsFor(genuine, [0.8, 0.9]);
  assert.equal(l.got, 0.13);
  assert.ok(l.close >= l.got * 1.3 - 1e-9);
  const tight = limitsFor(genuine, [0.14, 0.2]); // another sign sits close: got is pulled under it
  assert.ok(tight.got <= 0.14 * 0.9 + 1e-9);
  assert.ok(tight.close >= tight.got);
  assert.equal(limitsFor([0.1, 0.2], []), null); // under 3 held-out takes: keep the engine defaults
});

test('leave one person out: every camera sign gets limits, held-out strangers mostly "got", other signs do not', () => {
  const takes = mergeRecordings(recordings());
  const res = compute(takes, signs);
  assert.equal(res.mode, 'person');
  assert.deepEqual(Object.keys(res.signs).sort(), ['fist', 'flat', 'grab', 'point', 'ripple']);
  for (const [id, r] of Object.entries(res.signs)) {
    assert.equal(r.takes, 15, id);
    assert.equal(r.people, 3, id);
    assert.equal(r.heldOut, 15, id);
    assert.ok(r.got > 0 && r.close >= r.got, `${id} limits ${r.got} ${r.close}`);
    assert.ok(r.heldOutGot >= 12, `${id}: only ${r.heldOutGot} of 15 held-out takes reached Got it`);
    assert.ok(r.impostorMin > r.got, `${id}: another sign (${r.impostorMin}) is not further than got (${r.got})`);
    assert.equal(r.heldOutGot + r.heldOutClose + r.heldOutAgain, r.heldOut, id);
  }
});

test('one person only: leave one take out and say so', () => {
  const res = compute(mergeRecordings(recordings(['p1'])), signs);
  assert.equal(res.mode, 'take');
  assert.equal(res.signs.flat.people, 1);
  assert.equal(res.signs.flat.heldOut, 5);
});

test('limitsFor with one person: 3 x the spread, never under the engine default, always well under the closest other sign', () => {
  const tight = [0.02, 0.02, 0.03, 0.03, 0.03]; // one very steady signer
  const a = limitsFor(tight, [0.9], { single: true });
  assert.equal(a.got, 0.18); // 3 x 0.03 = 0.09 is under the default, so the default holds
  assert.ok(a.close >= a.got * 1.3 - 1e-9);
  const wide = [0.1, 0.12, 0.15, 0.2, 0.3];
  assert.equal(limitsFor(wide, [5], { single: true }).got, 0.3); // 3 x 0.3 = 0.9, but never over 0.3
  assert.equal(limitsFor(wide, [0.4], { single: true }).got, 0.24); // ... and not over 0.6 x the closest other sign
  const near = limitsFor(tight, [0.2, 0.3], { single: true }); // another sign at 0.2: got stays under 0.6 x 0.2
  assert.ok(near.got <= 0.12 + 1e-9, `got ${near.got}`);
  assert.ok(near.close >= near.got);
  assert.ok(limitsFor(tight, [0.9], { single: true }).got > limitsFor(tight, [0.9]).got, 'wider than the many-person rule');
});

test('the 3 x spread and the cap are used by compute() when one person is recorded', () => {
  const res = compute(mergeRecordings(recordings(['p1'])), signs);
  for (const [id, r] of Object.entries(res.signs)) {
    assert.ok(r.got <= 0.6 * r.impostorMin + 1e-3, `${id}: got ${r.got} is not under 0.6 x ${r.impostorMin}`);
  }
});

// ---------- A5: a sign calibration cannot separate is uncalibrated; limits round down ----------
test('A5: genuine .10/.12/.13 with another sign at 0 is uncalibrated (no zero limits, no defaults)', () => {
  for (const single of [false, true]) {
    const l = limitsFor([0.1, 0.12, 0.13], [0, 0.5], { single });
    assert.equal(l.uncalibrated, true, `single=${single}: ${JSON.stringify(l)}`);
    assert.equal(l.got, null);
    assert.equal(l.close, null);
  }
});

test('A5: another sign at .0006 never ends up inside "Got it" (rounding down, so uncalibrated)', () => {
  for (const single of [false, true]) {
    const l = limitsFor([0.1, 0.12, 0.13], [0.0006], { single });
    assert.ok(l.got === null || l.got < 0.0006, `single=${single}: got ${l.got} admits the other sign at .0006`);
    assert.equal(l.uncalibrated, true);
  }
});

test('A5: limits round down, never up', () => {
  assert.equal(limitsFor([0.1, 0.11, 0.1234], [0.9]).got, 0.123);
  const capped = limitsFor([0.05, 0.05, 0.05, 0.12], [0.1111]); // p90 0.12 is over the cap 0.9 x 0.1111 = 0.09999
  assert.equal(capped.got, 0.099);
  assert.ok(capped.got < 0.1111 * 0.9);
});

test('A5: a sign recorded twice under two names cannot be told apart, so it is uncalibrated and not checked', () => {
  const twin = { id: 'flat2', hands: 1, moving: false, camera: true, check: 'camera' };
  const s2 = [...signs, twin];
  const rec = recordings();
  for (const f of rec) {
    f.takes.push(...f.takes.filter((t) => t.signId === 'flat').map((t, k) => ({ ...t, signId: 'flat2', frames: stillTake(H.flat, 77000 + k + f.person.length * 31) })));
  }
  const dir = mkdtempSync(join(tmpdir(), 'sanket-a5-'));
  const files = rec.map((r) => {
    const p = join(dir, `sanket-recordings-${r.person}.json`);
    writeFileSync(p, JSON.stringify(r));
    return p;
  });
  const signsPath = join(dir, 'signs.json');
  writeFileSync(signsPath, JSON.stringify(s2));
  const appOut = join(dir, 'app.json');
  const logs = [];
  const res = runThresholds([...files, '--signs', signsPath, '--eval-out', join(dir, 'eval.json'), '--app-out', appOut], (l) => logs.push(l));
  assert.equal(res.signs.flat2.uncalibrated, true, JSON.stringify(res.signs.flat2));
  assert.equal(res.signs.flat.uncalibrated, true, JSON.stringify(res.signs.flat));
  const app = JSON.parse(readFileSync(appOut, 'utf8'));
  assert.deepEqual(app.flat2, { got: null, close: null, uncalibrated: true });
  assert.match(logs.join('\n'), /UNCALIBRATED flat2/);
  // the runtime reads exactly that file: flat2 is not checked at all, the other signs use their written numbers
  const ctx = { templates: buildTemplates(mergeRecordings(rec), s2), thresholds: app, signs: s2 };
  assert.equal(matchStill(stillTake(H.flat, 99001), 'flat2', ctx).state, 'not-ready');
  const fist = matchStill(stillTake(H.fist, 99002), 'fist', ctx);
  assert.equal(fist.defaults, false);
  assert.equal(fist.band, fist.dist <= app.fist.got ? 'got' : fist.dist <= app.fist.close ? 'close' : 'again');
});

test('A5: the held-out counts are made with the exact written limits', () => {
  const takes = mergeRecordings(recordings());
  const res = compute(takes, signs);
  const { rows } = leaveOneOut(takes, signs);
  for (const [id, r] of Object.entries(res.signs)) {
    const got = rows[id].genuine.filter((d) => d <= r.got).length;
    assert.equal(r.heldOutGot, got, id);
  }
});

test('a sign with too few takes keeps the engine defaults and is not written to the app file', () => {
  const rec = recordings();
  for (const f of rec) f.takes = f.takes.filter((t) => t.signId !== 'ripple' || (f.person === 'p1' && t.take === 1));
  const res = compute(mergeRecordings(rec), signs);
  assert.equal(res.signs.ripple.defaults, true);
  assert.equal(res.signs.ripple.got, null);
  assert.equal(res.signs.flat.defaults, false);
});

test('the command line: recordings in, templates.json and both thresholds files out', () => {
  const dir = mkdtempSync(join(tmpdir(), 'sanket-thresholds-'));
  const files = recordings().map((r) => {
    const p = join(dir, `sanket-recordings-${r.person}.json`);
    writeFileSync(p, JSON.stringify(r));
    return p;
  });
  const signsPath = join(dir, 'signs.json');
  writeFileSync(signsPath, JSON.stringify(signs));
  const out = join(dir, 'templates.json');
  const logs = [];
  runBuild([...files, '--out', out, '--signs', signsPath], (l) => logs.push(l));
  const templates = JSON.parse(readFileSync(out, 'utf8'));
  assert.equal(Object.keys(templates).length, 5);
  assert.match(logs[0], /read 75 takes from 3 files; kept 75 recordings for 5 signs/);

  const evalOut = join(dir, 'eval-thresholds.json');
  const appOut = join(dir, 'app-thresholds.json');
  const printed = [];
  runThresholds([...files, '--signs', signsPath, '--eval-out', evalOut, '--app-out', appOut], (l) => printed.push(l));
  const app = JSON.parse(readFileSync(appOut, 'utf8'));
  assert.deepEqual(Object.keys(app).sort(), ['fist', 'flat', 'grab', 'point', 'ripple']);
  for (const v of Object.values(app)) assert.deepEqual(Object.keys(v), ['got', 'close']);
  const ev = JSON.parse(readFileSync(evalOut, 'utf8'));
  assert.equal(ev.flat.mode, 'person');
  assert.equal(ev.flat.people, 3);
  const text = printed.join('\n');
  assert.match(text, /leave-one-person-out/);
  assert.match(text, /sign\s+takes\s+people/);
  assert.match(text, /5 of 5 signs got limits/);
  assert.throws(() => runThresholds(['--recordings-dir', dir + '/none']), /usage/); // no file and nothing in the folder
  // no file named: everything in the recordings folder, here the three people
  const viaDir = [];
  runThresholds(['--recordings-dir', dir, '--signs', signsPath, '--no-write'], (l) => viaDir.push(l));
  assert.match(viaDir[0], /read 75 takes from 3 files/);
});
