// Progress store: streak rule, minutes, learned list, week dots, storage failures. `node --test tests/progress.test.mjs`
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createProgress, KEY, dayKey } from '../js/engine/progress.js';

const fakeStorage = () => {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), m };
};

test('first lesson starts the streak at 1', () => {
  const p = createProgress(fakeStorage());
  p.touchStreak('2026-11-28');
  assert.equal(p.streakNow('2026-11-28'), 1);
});

test('a second lesson on the same day keeps the streak at 1', () => {
  const p = createProgress(fakeStorage());
  p.touchStreak('2026-11-28');
  p.touchStreak('2026-11-28');
  assert.equal(p.streakNow('2026-11-28'), 1);
});

test('consecutive days add one each, across a month end', () => {
  const p = createProgress(fakeStorage());
  for (const d of ['2026-11-29', '2026-11-30', '2026-12-01']) p.touchStreak(d);
  assert.equal(p.streakNow('2026-12-01'), 3);
});

test('a missed day resets the streak to 1 on the next lesson', () => {
  const p = createProgress(fakeStorage());
  p.touchStreak('2026-11-26');
  p.touchStreak('2026-11-27');
  p.touchStreak('2026-11-29');
  assert.equal(p.read().streak.count, 1);
});

test('streak still shows yesterday\'s count today, and 0 after a missed day', () => {
  const p = createProgress(fakeStorage());
  p.touchStreak('2026-11-26');
  p.touchStreak('2026-11-27');
  assert.equal(p.streakNow('2026-11-28'), 2, 'lesson not done yet today: streak is still alive');
  assert.equal(p.streakNow('2026-11-29'), 0, 'a whole day missed: streak is gone');
});

test('minutes on one day add up and other days stay apart', () => {
  const p = createProgress(fakeStorage());
  p.addMinutes(4, '2026-11-28');
  p.addMinutes(3, '2026-11-28');
  p.addMinutes(2, '2026-11-29');
  assert.equal(p.minutesOn('2026-11-28'), 7);
  assert.equal(p.minutesOn('2026-11-29'), 2);
  assert.equal(p.minutesOn('2026-11-30'), 0);
});

test('negative or fractional minutes never go below zero and are rounded', () => {
  const p = createProgress(fakeStorage());
  p.addMinutes(-5, '2026-11-28');
  p.addMinutes(2.6, '2026-11-28');
  assert.equal(p.minutesOn('2026-11-28'), 3);
});

test('the learned list has no duplicates, in the order first learned', () => {
  const p = createProgress(fakeStorage());
  p.markLearned(['hello', 'yes']);
  p.markLearned(['yes', 'no', 'hello']);
  p.markLearned(['no', 'no']);
  assert.deepEqual(p.read().learned, ['hello', 'yes', 'no']);
});

test('progress is kept: a new store over the same storage reads it back', () => {
  const st = fakeStorage();
  const a = createProgress(st);
  a.markLearned(['hello']);
  a.touchStreak('2026-11-28');
  a.addMinutes(5, '2026-11-28');
  const b = createProgress(st);
  assert.deepEqual(b.read().learned, ['hello']);
  assert.equal(b.streakNow('2026-11-28'), 1);
  assert.equal(b.minutesOn('2026-11-28'), 5);
  assert.ok(st.m.has(KEY));
});

test('week dots run Monday first and light the days with minutes', () => {
  const p = createProgress(fakeStorage());
  p.addMinutes(3, '2026-11-24'); // Tuesday
  p.addMinutes(2, '2026-11-28'); // Saturday
  const w = p.week('2026-11-28');
  assert.equal(w.length, 7);
  assert.equal(w[0].day, '2026-11-23');
  assert.deepEqual(w.map((d) => d.on), [false, true, false, false, false, true, false]);
});

test('corrupt or blocked storage falls back to memory without throwing', () => {
  const bad = { getItem: () => '{not json', setItem: () => { throw new Error('full'); } };
  const p = createProgress(bad);
  p.markLearned(['hello']);
  assert.deepEqual(p.read().learned, ['hello']);
  const none = createProgress({ getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); } });
  none.touchStreak('2026-11-28');
  assert.equal(none.streakNow('2026-11-28'), 1);
});

// A8: storage that still reads old data but throws on every write (over quota). The in-memory copy must win.
const readOnlyStorage = (old) => {
  let writes = 0;
  let healed = false;
  const m = new Map(Object.entries(old));
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => { writes++; if (!healed) throw new Error('QuotaExceededError'); m.set(k, String(v)); },
    heal: () => { healed = true; },
    get writes() { return writes; },
    m,
  };
};
const oldSaved = () => JSON.stringify({ streak: { count: 1, last: '2026-11-27' }, learned: ['hello'], results: {}, minutes: { '2026-11-27': 4 } });

test('A8: when a write fails, the next read still shows what was just saved (not the stale stored copy)', () => {
  const st = readOnlyStorage({ [KEY]: oldSaved() });
  const p = createProgress(st);
  p.markLearned(['water']);
  assert.deepEqual(p.read().learned, ['hello', 'water'], 'Water was learned and must not vanish');
  p.touchStreak('2026-11-28');
  assert.equal(p.read().streak.count, 2, 'a newly earned streak must survive in the same tab');
  p.addMinutes(3, '2026-11-28');
  assert.equal(p.minutesOn('2026-11-28'), 3);
  assert.deepEqual(p.read().learned, ['hello', 'water']);
  assert.ok(st.writes >= 3, 'every update still tries to save');
});

test('A8: memory stays authoritative until a later write succeeds, then storage has everything', () => {
  const st = readOnlyStorage({ [KEY]: oldSaved() });
  const p = createProgress(st);
  p.markLearned(['water']);
  assert.deepEqual(JSON.parse(st.m.get(KEY)).learned, ['hello'], 'nothing was saved yet');
  st.heal(); // storage works again
  p.setResult('water', 'got', '2026-11-28T10:00:00Z');
  const saved = JSON.parse(st.m.get(KEY));
  assert.deepEqual(saved.learned, ['hello', 'water'], 'the earlier unsaved change is saved with the next good write');
  assert.equal(saved.results.water.band, 'got');
  assert.deepEqual(createProgress(st).read().learned, ['hello', 'water']);
});

test('A8: with storage that works, another tab\'s newer data is still picked up on read', () => {
  const st = fakeStorage();
  const a = createProgress(st);
  a.markLearned(['hello']);
  const b = createProgress(st);
  b.markLearned(['yes']);
  assert.deepEqual(a.read().learned, ['hello', 'yes']);
});

test('toPractise lists Close and Try again, newest first, and drops signs that passed', () => {
  const p = createProgress(fakeStorage());
  p.setResult('hello', 'close', '2026-11-28T08:00:00Z');
  p.setResult('yes', 'again', '2026-11-28T09:00:00Z');
  p.setResult('no', 'got', '2026-11-28T10:00:00Z');
  assert.deepEqual(p.toPractise().map((r) => r.id), ['yes', 'hello']);
});

test('dayKey is the local calendar day with zero padding', () => {
  assert.equal(dayKey(new Date(2026, 0, 5, 23, 59)), '2026-01-05');
});

test('reset clears everything', () => {
  const p = createProgress(fakeStorage());
  p.markLearned(['hello']);
  p.touchStreak('2026-11-28');
  p.reset();
  assert.deepEqual(p.read(), { streak: { count: 0, last: null }, learned: [], shown: [], results: {}, minutes: {} });
});

// A10: covered ("learned": went through the lesson) is not shown ("shown": quiz right or camera Got it).
test('A10: markLearned covers a sign but does not mark it shown', () => {
  const p = createProgress(fakeStorage());
  p.markLearned(['hello', 'yes']);
  assert.deepEqual(p.read().learned, ['hello', 'yes']);
  assert.deepEqual(p.read().shown, []);
});

test('A10: a camera Got it marks the sign shown; Close and Try again do not', () => {
  const p = createProgress(fakeStorage());
  p.setResult('hello', 'got');
  p.setResult('yes', 'close');
  p.setResult('no', 'again');
  assert.deepEqual(p.read().shown, ['hello']);
  p.setResult('hello', 'again'); // a later miss does not un-show it
  assert.deepEqual(p.read().shown, ['hello']);
});

test('A10: markShown has no duplicates; old saved data without "shown" is rebuilt from camera Got it results', () => {
  const p = createProgress(fakeStorage());
  p.markShown(['yes', 'yes']);
  assert.deepEqual(p.read().shown, ['yes']);
  const st = fakeStorage();
  st.setItem(KEY, JSON.stringify({ streak: { count: 1, last: '2026-11-27' }, learned: ['hello', 'yes'], results: { hello: { band: 'got', at: 'x' }, yes: { band: 'close', at: 'y' } }, minutes: {} }));
  const old = createProgress(st).read();
  assert.deepEqual(old.learned, ['hello', 'yes'], 'learned keeps its meaning and its name');
  assert.deepEqual(old.shown, ['hello']);
});

// The lesson-done view with a tiny fake context.
import { doneView } from '../js/screens/complete.js';
import { runs, freshRun } from '../js/screens/quiz.js';

const lessonData = (cameraCount = 0) => {
  const signs = ['hello', 'thank-you', 'please', 'sorry', 'yes'].map((id) => ({ id, word: id === 'thank-you' ? 'Thank you' : id[0].toUpperCase() + id.slice(1), check: 'watch' }));
  return { signs, byId: Object.fromEntries(signs.map((s) => [s.id, s])), total: 30, cameraCount, lessons: [], lessonById: {} };
};
const lessonOf = (data) => ({ id: 'tl1', signs: data.signs.map((s) => s.id), title: 'T' });
const ctxFor = (data, progress) => ({ data, progress, today: '2026-11-28' });
const text = (html) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

test('A10: skipping every quiz never says "You can now sign" and lists nothing as checked', () => {
  const data = lessonData(); const lesson = lessonOf(data);
  const progress = createProgress(fakeStorage());
  freshRun(lesson.id); // watched only: no answers
  const { body } = doneView(ctxFor(data, progress), lesson);
  assert.doesNotMatch(body, /You can now sign/);
  assert.doesNotMatch(body, /Signs you know now/);
  assert.match(text(body), /You went through Hello, Thank you, Please, Sorry and Yes\./);
  assert.match(text(body), /None of these signs is checked yet/);
  assert.match(body, /data-stat="checked"><span class="num">0 of 5</);
  assert.match(body, /data-stat="new"><span class="num">5</);
  assert.deepEqual(progress.read().learned.length, 5, 'finishing still unlocks the next lesson');
  assert.deepEqual(progress.read().shown, []);
});

test('A10: checked signs are listed apart from covered ones; a wrong answer is not checked', () => {
  const data = lessonData(); const lesson = lessonOf(data);
  const progress = createProgress(fakeStorage());
  freshRun(lesson.id);
  progress.markShown(['hello']); // what quiz.js does on a right answer
  runs[lesson.id].answers = { 0: 'hello', 1: 'yes' }; // question 1 was answered wrong
  const t = text(doneView(ctxFor(data, progress), lesson).body);
  assert.match(t, /You went through Hello, Thank you, Please, Sorry and Yes\./);
  assert.match(t, /Checked: Hello\. Not checked yet: Thank you, Please, Sorry and Yes\./);
  assert.match(t, /1 of 5 signs checked/);
});

test('A10: repeating a lesson counts only signs not covered before as new', () => {
  const data = lessonData(); const lesson = lessonOf(data);
  const progress = createProgress(fakeStorage());
  progress.markLearned(['hello', 'yes']); // covered in an earlier run
  freshRun(lesson.id);
  assert.match(doneView(ctxFor(data, progress), lesson).body, /data-stat="new"><span class="num">3</);
  freshRun(lesson.id); // the same lesson again
  assert.match(doneView(ctxFor(data, progress), lesson).body, /data-stat="new"><span class="num">0</);
});

test('A10: with a camera, the hint names the camera; without one it names only the quick check', () => {
  const lesson = lessonOf(lessonData());
  freshRun(lesson.id);
  assert.match(text(doneView(ctxFor(lessonData(12), createProgress(fakeStorage())), lesson).body), /quick check or the camera/);
  freshRun(lesson.id);
  assert.doesNotMatch(text(doneView(ctxFor(lessonData(0), createProgress(fakeStorage())), lesson).body), /camera/);
});
