import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { gloss } from '../js/engine/gloss.js';

// The real 30 sign ids (docs/FACTS.md section 6: 20 words, numbers 1 to 10). If the foundation's
// js/data/signs.json exists the test reads it (never edits it); otherwise it uses this list.
const FALLBACK = [
  ['hello', 'Hello'], ['thank-you', 'Thank you'], ['sorry', 'Sorry'], ['please', 'Please'], ['water', 'Water'],
  ['food', 'Food'], ['help', 'Help'], ['teacher', 'Teacher'], ['school', 'School'], ['mother', 'Mother'],
  ['father', 'Father'], ['friend', 'Friend'], ['yes', 'Yes'], ['no', 'No'], ['good', 'Good'], ['bad', 'Bad'],
  ['name', 'Name'], ['what', 'What'], ['where', 'Where'], ['how', 'How'],
  ['one', 'One'], ['two', 'Two'], ['three', 'Three'], ['four', 'Four'], ['five', 'Five'],
  ['six', 'Six'], ['seven', 'Seven'], ['eight', 'Eight'], ['nine', 'Nine'], ['ten', 'Ten'],
].map(([id, word]) => ({ id, word, clip: `clips/${id}.mp4`, aliases: [word.toLowerCase()] }));

const file = new URL('../js/data/signs.json', import.meta.url);
let SIGNS = FALLBACK;
if (existsSync(file)) {
  const raw = JSON.parse(readFileSync(file, 'utf8'));
  const rows = Array.isArray(raw) ? raw : raw.signs || [];
  if (rows.length === 30) SIGNS = rows;
}
const idOf = (word) => {
  const row = SIGNS.find((s) => s.word === word);
  assert.ok(row, `sign list has "${word}"`);
  return row.id;
};
const out = (sentence, signs = SIGNS) => gloss(sentence, signs).map((g) => [g.word, g.signId]);

test('the sign list has the 30 signs the tests rely on', () => {
  assert.equal(SIGNS.length, 30);
  assert.equal(new Set(SIGNS.map((s) => s.id)).size, 30);
});

test('1. "Where is your book?" -> YOUR, BOOK, WHERE (YOUR and BOOK have no clip)', () => {
  assert.deepEqual(out('Where is your book?'), [['YOUR', null], ['BOOK', null], ['WHERE', idOf('Where')]]);
});

test('2. "What is your name?" -> YOUR, NAME, WHAT', () => {
  assert.deepEqual(out('What is your name?'), [['YOUR', null], ['NAME', idOf('Name')], ['WHAT', idOf('What')]]);
});

test('3. "Thank you, teacher." keeps the two-word sign as one word', () => {
  assert.deepEqual(out('Thank you, teacher.'), [['THANK YOU', idOf('Thank you')], ['TEACHER', idOf('Teacher')]]);
});

test('4. "Please help me" -> PLEASE, HELP, ME', () => {
  assert.deepEqual(out('Please help me'), [['PLEASE', idOf('Please')], ['HELP', idOf('Help')], ['ME', null]]);
});

test('5. "I want water and food" drops "and"', () => {
  assert.deepEqual(out('I want water and food'), [['I', null], ['WANT', null], ['WATER', idOf('Water')], ['FOOD', idOf('Food')]]);
});

test('6. "How are you?" -> YOU, HOW (the question word goes last)', () => {
  assert.deepEqual(out('How are you?'), [['YOU', null], ['HOW', idOf('How')]]);
});

test('7. a name stays as written text: "Hello, my name is Aarav."', () => {
  const g = gloss('Hello, my name is Aarav.', SIGNS);
  assert.deepEqual(g.map((x) => [x.word, x.signId]), [['HELLO', idOf('Hello')], ['MY', null], ['NAME', idOf('Name')], ['AARAV', null]]);
  assert.equal(g[3].text, 'Aarav');
});

test('8. "Is the school good?" drops "is" and "the"', () => {
  assert.deepEqual(out('Is the school good?'), [['SCHOOL', idOf('School')], ['GOOD', idOf('Good')]]);
});

test('9. "I am sorry, mother" drops "am"', () => {
  assert.deepEqual(out('I am sorry, mother'), [['I', null], ['SORRY', idOf('Sorry')], ['MOTHER', idOf('Mother')]]);
});

test('10. plurals reach the sign: "Yes, my friends are good"', () => {
  assert.deepEqual(out('Yes, my friends are good'), [['YES', idOf('Yes')], ['MY', null], ['FRIEND', idOf('Friend')], ['GOOD', idOf('Good')]]);
});

test('11. "Where is the school?" -> SCHOOL, WHERE', () => {
  assert.deepEqual(out('Where is the school?'), [['SCHOOL', idOf('School')], ['WHERE', idOf('Where')]]);
});

test('12. a contraction splits: "What\'s your name?" -> YOUR, NAME, WHAT', () => {
  assert.deepEqual(out("What's your name?"), [['YOUR', null], ['NAME', idOf('Name')], ['WHAT', idOf('What')]]);
});

test('13. a digit reaches the number sign: "I have 3 friends"', () => {
  assert.deepEqual(out('I have 3 friends'), [['I', null], ['HAVE', null], ['THREE', idOf('Three')], ['FRIEND', idOf('Friend')]]);
});

test('14. speech without punctuation or capitals: "where is the school"', () => {
  assert.deepEqual(out('where is the school'), [['SCHOOL', idOf('School')], ['WHERE', idOf('Where')]]);
});

test('15. only filler words, an empty string and null give an empty list', () => {
  assert.deepEqual(gloss('Is it the?', SIGNS), []);
  assert.deepEqual(gloss('', SIGNS), []);
  assert.deepEqual(gloss(null, SIGNS), []);
  assert.deepEqual(gloss('   ', SIGNS), []);
});

test('16. a sign row with no clip counts as no sign; aliases and Hindi words are matched', () => {
  const list = [
    { id: 'water', word: 'Water', clip: 'clips/water.mp4', aliases: ['water', 'paani', 'पानी'] },
    { id: 'food', word: 'Food', clip: '', aliases: ['food'] },
  ];
  assert.deepEqual(out('paani', list), [['WATER', 'water']]);
  assert.deepEqual(out('पानी', list), [['WATER', 'water']]);
  assert.deepEqual(out('food', list), [['FOOD', null]]);
});

test('17. two question words both go to the end, in order', () => {
  assert.deepEqual(out('What where is your book'), [['YOUR', null], ['BOOK', null], ['WHAT', idOf('What')], ['WHERE', idOf('Where')]]);
});

test('18. gloss never reads js/data itself: it works with a tiny sign list', () => {
  assert.deepEqual(out('Water please', [{ id: 'w', word: 'Water', clip: 'x.mp4' }]), [['WATER', 'w'], ['PLEASE', null]]);
});
