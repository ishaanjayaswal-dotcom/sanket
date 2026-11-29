// The camera reader's decisions on real recorded hands (AUDIT-r2 A1 and B2).
// Frames from the ISLRTC signer's takes (eval/recordings/sanket-recordings-islrtc.json) go through readWindow(), the
// exact read the Interpret screen does every half second (js/engine/reader.js), with the shipped templates and limits.
// A sign done backwards or frozen on one frame must never become a caption word by itself: at most it is a question
// ("Was it X?" / "Was it X or Y?") that only a tap commits. The same takes played forwards are read as their own word.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readWindow, decideRead, WINDOW } from '../js/engine/reader.js';
import { matchMoving } from '../js/engine/match.js';
import { NEGATIVES, GATE_NEGATIVES } from '../eval/thresholds.mjs';

const read = (p) => JSON.parse(readFileSync(new URL(`../${p}`, import.meta.url), 'utf8'));
const signs = read('js/data/signs.json');
const templates = read('js/data/templates.json');
const thresholds = read('js/data/thresholds.json');
const takes = read('eval/recordings/sanket-recordings-islrtc.json').takes;
const ctx = { signs, templates, thresholds };
// the signs the app really checks: planned camera AND a real calibration (app.js; an uncalibrated sign is watch only)
const camera = signs.filter((s) => s.check === 'camera' && thresholds[s.id] && thresholds[s.id].got > 0);
// DECISIONS 25: reversed and held takes are measured but no longer cap "Got it", so the tests that a reversed or held
// take never reads "Got it" / never becomes a word are SKIPPED, not passed. They run again when GATE_NEGATIVES is true.
const NEG_SKIP = GATE_NEGATIVES ? false : 'DECISIONS 25: reversed / held no longer cap Got it (GATE_NEGATIVES false)';
const moving = camera.filter((s) => s.moving);
const STEP = 12; // frames between reads: 25 fps x 0.5 s

/**
 * Play frames into a reader the way the camera does: a buffer of the last 60 frames, a read every STEP frames and one
 * at the end, accept() as interpret.js does it (word added, buffer emptied, the same sign not added again until the
 * hands leave). Returns {words, asked: [pending lists offered], unknown: count}.
 */
function play(frames) {
  let buf = [];
  let lastWord = null;
  const words = [];
  const asked = [];
  let unknown = 0;
  for (let i = 0; i < frames.length; i++) {
    buf.push(frames[i]);
    if (buf.length > 60) buf.shift();
    if ((i + 1) % STEP !== 0 && i !== frames.length - 1) continue;
    const d = readWindow(buf, { ctx, ready: true, lastWord });
    if (!d) continue;
    if (d.accept) {
      words.push(d.accept);
      lastWord = { id: d.accept, needGone: true };
      buf = [];
    } else if (d.pending) asked.push(d.pending);
    else if (d.unknown) unknown += 1;
  }
  return { words, asked, unknown };
}
// A still sign is held: its take (9 to 15 frames) repeated to 2 s, the way a person keeps the pose up.
const hold = (frames, n = 50) => Array.from({ length: Math.max(n, frames.length) }, (_, i) => frames[i % frames.length]);
const sources = (id) => [
  ...takes.filter((t) => t.signId === id).map((t) => ({ name: `take ${t.take}`, frames: t.frames })),
  ...templates[id].map((t, i) => ({ name: `template ${i + 1}`, frames: t.frames })),
];

test('setup: the reader reads every camera sign, at least 5 of them moving', () => {
  // 8 and 5 since No went to watch only (RESULT-F4.md: its own clip could not reach Got it under a limit that keeps
  // No-backwards out). The 4-sign cut (Hello, Thank you, Please, Yes) moves Water, Good, One and Two to watch only:
  // 4 camera signs, all moving. Every one of them is still tested below, so the per-sign checks are not weaker.
  // DECISIONS 25 (2026-11-29, two people): Please and Thank you cannot be told from each other across people, so
  // calibration makes them watch only; Hello and Yes stay. 2 camera signs, both moving.
  assert.ok(camera.length >= 2, `${camera.length} camera signs`);
  assert.ok(moving.length >= 2, `${moving.length} moving camera signs`);
  for (const s of camera) assert.ok(templates[s.id] && thresholds[s.id] && thresholds[s.id].got > 0, s.id);
  // the window holds a whole recorded take of every moving sign but Please (56 to 66 frames, scored on its best part)
  for (const s of moving.filter((x) => x.id !== 'please')) {
    for (const t of takes.filter((x) => x.signId === s.id)) assert.ok(t.frames.length <= WINDOW, `${s.id} take ${t.take}: ${t.frames.length}`);
  }
});

for (const s of moving) {
  for (const [kind, make] of Object.entries(NEGATIVES)) {
    test(`B2: ${s.id} ${kind} never becomes a caption word (every take and every shipped example)`, { skip: NEG_SKIP }, () => {
      for (const src of sources(s.id)) {
        const r = play(make(src.frames));
        assert.deepEqual(r.words, [], `${s.id} ${kind} ${src.name} was captioned ${JSON.stringify(r.words)}`);
      }
    });
  }
}

for (const s of camera) {
  test(`${s.id} played forwards is read as ${s.id} and as no other word`, () => {
    for (const t of takes.filter((x) => x.signId === s.id)) {
      const r = play(s.moving ? t.frames : hold(t.frames));
      assert.ok(r.words.includes(s.id), `${s.id} take ${t.take}: words ${JSON.stringify(r.words)}, asked ${JSON.stringify(r.asked)}`);
      assert.deepEqual(r.words.filter((w) => w !== s.id), [], `${s.id} take ${t.take} also captioned ${JSON.stringify(r.words)}`);
    }
  });
}

test('A1: every reversed Water take scores at or over Water\'s Got it limit (never Got it)', { skip: NEG_SKIP || (!thresholds.water && 'Water is watch only: no limit') }, () => {
  const got = thresholds.water.got;
  const water = takes.filter((t) => t.signId === 'water');
  assert.equal(water.length, 7);
  for (const t of water) {
    const r = matchMoving(NEGATIVES.reversed(t.frames), 'water', ctx);
    assert.equal(r.state, 'ok');
    assert.ok(r.dist > got, `reversed water take ${t.take}: ${r.dist.toFixed(5)} <= got ${got}`);
    assert.notEqual(r.band, 'got', `reversed water take ${t.take}`);
  }
});

test('A1: for every moving camera sign, no reversed or held take reads Got it against the shipped limits', { skip: NEG_SKIP }, () => {
  for (const s of moving) {
    for (const [kind, make] of Object.entries(NEGATIVES)) {
      for (const src of sources(s.id)) {
        const r = matchMoving(make(src.frames), s.id, ctx);
        if (r.state === 'ok') assert.notEqual(r.band, 'got', `${s.id} ${kind} ${src.name}: ${r.dist.toFixed(4)} <= ${thresholds[s.id].got}`);
      }
    }
  }
});

// ---------- decideRead: only a sure Got it is a word ----------
const res = (best, second = null, sure = !second) => ({ state: 'ok', best, second, sure });
const got = (signId) => ({ signId, band: 'got' });
const close = (signId) => ({ signId, band: 'close' });

test('B2 decideRead: a lone Close is a question "Was it X?", never a word', () => {
  const d = decideRead({ lost: false, ready: true, result: res(close('hello')), lastWord: null });
  assert.equal(d.accept, null);
  assert.deepEqual(d.pending, ['hello']);
});

test('B2 decideRead: a sure Close is still a question; a sure Got it is the word', () => {
  assert.equal(decideRead({ lost: false, ready: true, result: { ...res(close('good')), sure: true }, lastWord: null }).accept, null);
  assert.equal(decideRead({ lost: false, ready: true, result: res(got('good')), lastWord: null }).accept, 'good');
});

test('B2 decideRead: Got it or Close with a runner-up asks "A or B?"', () => {
  assert.deepEqual(decideRead({ lost: false, ready: true, result: res(got('water'), close('hello'), false), lastWord: null }).pending, ['water', 'hello']);
  assert.deepEqual(decideRead({ lost: false, ready: true, result: res(close('water'), close('hello'), false), lastWord: null }).pending, ['water', 'hello']);
});

test('B2 decideRead: no lone question about the word just added while it is still held', () => {
  const d = decideRead({ lost: false, ready: true, result: res(close('hello')), lastWord: { id: 'hello', needGone: true } });
  assert.equal(d.accept, null);
  assert.equal(d.pending, null);
  const again = decideRead({ lost: false, ready: true, result: res(close('hello')), lastWord: { id: 'hello', needGone: false } });
  assert.deepEqual(again.pending, ['hello'], 'after the hands left, the same sign can be asked about again');
});

test('B2 decideRead: nothing inside its range is "I don\'t know"', () => {
  const d = decideRead({ lost: false, ready: true, result: res({ signId: 'water', band: 'again' }, null, false), lastWord: null });
  assert.equal(d.unknown, true);
  assert.equal(d.pending, null);
  assert.equal(d.accept, null);
});
