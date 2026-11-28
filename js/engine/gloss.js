// A typed or spoken sentence -> meaning words in simple ISL order. Pure function, no imports:
// the sign list is passed in, so this file never reads js/data.
//
// The rule (simple, and to be checked by a deaf signer): drop small filler words, keep the meaning
// words in the order said, and move the question word to the end. "Where is your book?" -> YOUR, BOOK, WHERE.

export const FILLERS = new Set([
  'a', 'an', 'the', 'is', 'are', 'am', 'was', 'were', 'be', 'been', 'being', 'do', 'does', 'did',
  'will', 'would', 'shall', 'should', 'can', 'could', 'may', 'might', 'to', 'of', 'it', 'and', 'or',
]);
export const QUESTION_WORDS = new Set(['what', 'where', 'who', 'whom', 'whose', 'when', 'why', 'how', 'which']);

// Everyday names for signs in the list. The target must still be in the list to give a clip.
const SYNONYMS = {
  mom: 'mother', mum: 'mother', mummy: 'mother', mama: 'mother', mommy: 'mother',
  dad: 'father', daddy: 'father', papa: 'father',
  hi: 'hello', hey: 'hello', thanks: 'thank you', thankyou: 'thank you',
};
const NUMBER_WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
const CONTRACTIONS = {
  "what's": ['what', 'is'], "where's": ['where', 'is'], "how's": ['how', 'is'], "who's": ['who', 'is'],
  "when's": ['when', 'is'], "it's": ['it', 'is'], "i'm": ['i', 'am'], "that's": ['that', 'is'],
};

function tokenise(sentence) {
  const text = String(sentence == null ? '' : sentence).replace(/[‘’]/g, "'");
  const found = text.match(/[\p{L}\p{M}\p{N}']+/gu) || [];
  const out = [];
  for (const raw of found) {
    const low = raw.toLowerCase().replace(/^'+|'+$/g, '');
    if (!low) continue;
    if (CONTRACTIONS[low]) {
      for (const part of CONTRACTIONS[low]) out.push({ raw: part, low: part });
      continue;
    }
    const clean = low.replace(/'s$/, '').replace(/'/g, '');
    if (!clean) continue;
    const rawClean = raw.replace(/'s$/i, '').replace(/'/g, '');
    out.push({ raw: rawClean, low: clean });
  }
  return out;
}

function phraseKey(text) {
  return (String(text).toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) || []).join(' ');
}

function buildIndex(signs) {
  const map = new Map();
  let longest = 1;
  for (const row of signs || []) {
    if (!row || !row.id) continue;
    const keys = [row.word, ...(Array.isArray(row.aliases) ? row.aliases : [])];
    for (const k of keys) {
      const key = phraseKey(k);
      if (!key || map.has(key)) continue;
      map.set(key, row);
      longest = Math.max(longest, key.split(' ').length);
    }
  }
  return { map, longest };
}

function singulars(w) {
  const list = [];
  if (w.length > 3 && w.endsWith('ies')) list.push(`${w.slice(0, -3)}y`);
  if (w.length > 3 && w.endsWith('es')) list.push(w.slice(0, -2));
  if (w.length > 2 && w.endsWith('s')) list.push(w.slice(0, -1));
  return list;
}

function lookup(map, low) {
  if (map.has(low)) return map.get(low);
  if (SYNONYMS[low] && map.has(SYNONYMS[low])) return map.get(SYNONYMS[low]);
  for (const s of singulars(low)) if (map.has(s)) return map.get(s);
  return null;
}

// gloss(sentence, signs) -> [{word, signId | null, text}]
//   word: the gloss in capitals, e.g. "THANK YOU"; signId: the sign's id when the list has it with a clip,
//   otherwise null (show it as written text, "no sign for this word yet"); text: the words as typed.
export function gloss(sentence, signs = []) {
  const tokens = tokenise(sentence).map((t) => {
    if (/^\d+$/.test(t.low) && Number(t.low) < NUMBER_WORDS.length) return { ...t, low: NUMBER_WORDS[Number(t.low)] };
    return t;
  });
  const { map, longest } = buildIndex(signs);
  const rows = [];
  for (let i = 0; i < tokens.length; ) {
    let row = null;
    let used = 1;
    for (let n = Math.min(longest, tokens.length - i); n >= 2; n--) {
      const hit = map.get(tokens.slice(i, i + n).map((t) => t.low).join(' '));
      if (hit) {
        row = hit;
        used = n;
        break;
      }
    }
    const t = tokens[i];
    if (!row) row = lookup(map, t.low);
    if (row) {
      const hasClip = row.clip === undefined || !!row.clip;
      rows.push({
        word: String(row.word).toUpperCase(),
        signId: hasClip ? row.id : null,
        text: tokens.slice(i, i + used).map((x) => x.raw).join(' '),
        question: tokens.slice(i, i + used).some((x) => QUESTION_WORDS.has(x.low)),
      });
    } else if (!FILLERS.has(t.low)) {
      rows.push({ word: t.low.toUpperCase(), signId: null, text: t.raw, question: QUESTION_WORDS.has(t.low) });
    }
    i += used;
  }
  const body = rows.filter((r) => !r.question);
  const asked = rows.filter((r) => r.question);
  return [...body, ...asked].map(({ word, signId, text }) => ({ word, signId, text }));
}
