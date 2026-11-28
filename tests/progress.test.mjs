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
  assert.deepEqual(p.read(), { streak: { count: 0, last: null }, learned: [], results: {}, minutes: {} });
});
