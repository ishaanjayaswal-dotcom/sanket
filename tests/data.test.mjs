// Data checks for Sanket: run with `node --test tests/data.test.mjs` from the repo root.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { createProgress, KEY } from '../js/engine/progress.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => JSON.parse(readFileSync(join(ROOT, p), 'utf8'));
const signs = read('js/data/signs.json');
const course = read('js/data/lessons.json');
const ids = signs.map((s) => s.id);

test('signs.json has 30 rows with unique ids', () => {
  assert.equal(signs.length, 30);
  assert.equal(new Set(ids).size, ids.length);
});

test('every sign has the contract fields', () => {
  for (const s of signs) {
    for (const k of ['id', 'word', 'hindi', 'category', 'clip', 'poster', 'source', 'hands', 'check', 'notes', 'credit']) {
      assert.ok(s[k] !== undefined && s[k] !== '', `${s.id}: missing ${k}`);
    }
    assert.ok(['camera', 'watch'].includes(s.check), `${s.id}: check is ${s.check}`);
    assert.equal(s.camera, s.check === 'camera', `${s.id}: camera and check disagree`);
    assert.ok(course.categories.some((c) => c.id === s.category), `${s.id}: unknown category ${s.category}`);
  }
});

test('camera candidates exist and are fewer than all signs', () => {
  const n = signs.filter((s) => s.check === 'camera').length;
  assert.ok(n > 0 && n < signs.length, `camera signs: ${n}`);
});

test('6 lessons of 5 signs, every lesson sign exists, every sign is taught once', () => {
  assert.equal(course.lessons.length, 6);
  const taught = [];
  for (const l of course.lessons) {
    assert.equal(l.signs.length, 5, `${l.id} has ${l.signs.length} signs`);
    for (const id of l.signs) assert.ok(ids.includes(id), `${l.id}: no sign ${id}`);
    taught.push(...l.signs);
  }
  assert.equal(new Set(taught).size, taught.length, 'a sign is taught twice');
  assert.deepEqual([...taught].sort(), [...ids].sort());
});

test('every unit lesson exists and every lesson is in a unit', () => {
  const inUnits = course.units.flatMap((u) => u.lessons);
  assert.deepEqual([...inUnits].sort(), course.lessons.map((l) => l.id).sort());
});

test('every clip and poster file exists and is not empty', () => {
  for (const s of signs) {
    for (const p of [s.clip, s.poster]) {
      const f = join(ROOT, p);
      assert.ok(existsSync(f), `${s.id}: missing ${p}`);
      assert.ok(statSync(f).size > 1000, `${s.id}: ${p} is too small`);
    }
  }
});

test('every clip has a word-label box for the quick check, inside the frame', () => {
  const labels = read('clips/labels.json');
  for (const id of ids) {
    const box = labels[id];
    assert.ok(Array.isArray(box) && box.length === 5, `${id}: no label box (run tools/find_labels.py)`);
    const [x, y, w, h, bg] = box;
    assert.match(bg, /^#[0-9a-f]{6}$/, `${id}: background colour ${bg}`);
    assert.ok(x >= 0 && y >= 0 && w > 0.03 && h > 0.05 && x + w <= 0.4 && y + h <= 0.6, `${id}: odd box ${box}`);
  }
});

test('progress store: key, streak rules and broken storage', () => {
  const mem = new Map();
  const store = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) };
  const p = createProgress(store);
  p.markLearned(['hello', 'hello', 'yes']);
  p.touchStreak('2026-11-27');
  p.touchStreak('2026-11-28');
  p.touchStreak('2026-11-28');
  p.addMinutes(3, '2026-11-28');
  assert.deepEqual(p.read().learned, ['hello', 'yes']);
  assert.equal(p.streakNow('2026-11-28'), 2);
  assert.equal(p.streakNow('2026-11-30'), 0);
  assert.equal(p.minutesOn('2026-11-28'), 3);
  assert.ok(mem.has(KEY));
  p.touchStreak('2026-12-01');
  assert.equal(p.read().streak.count, 1);

  const broken = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); } };
  const q = createProgress(broken);
  q.markLearned(['water']);
  assert.deepEqual(q.read().learned, ['water']);

  mem.set(KEY, '{not json');
  assert.deepEqual(createProgress(store).read().learned, []);
});
