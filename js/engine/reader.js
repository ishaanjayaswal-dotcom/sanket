// The reader's decision, as plain functions with no browser in them (so `node --test` can run them).
// The camera reader (js/screens/interpret.js) calls these every half second on the last frames it saw.
//
// A "guess" is the question "Was it A or B?". It is only worth answering while the camera still sees what it
// asked about, so it has an explicit lifetime: it is replaced or cleared by every later read, it ends when the
// hands are lost, a different sign appears, the camera stops or flips, and it runs out after PENDING_MS unrefreshed.

import { recognise, seen, MIN_SEEN } from './match.js';

export const PENDING_MS = 8000;
// Frames the matcher looks at: 50 is 2 s at 25 fps, the same span the Practice capture judges (practice.js CAPTURE_MS)
// and long enough to hold a whole sign as recorded (Yes and No take 1.5 to 1.9 s). A shorter window only ever sees part
// of the sign, which reads Close at best and so is only ever a question.
export const WINDOW = 50;
export const MIN_FRAMES = 10; // fewer frames than this in the buffer: no read yet

/**
 * One read of the camera buffer, exactly as the reader does it every half second: the last WINDOW frames, "lost" when
 * under MIN_SEEN of them hold hands (which also lets the last word be signed again), else recognise() then decideRead().
 * buf: frames (vecs or stored points), oldest first. o: {ctx: {templates, thresholds, signs}, ready, lastWord}.
 * Returns decideRead()'s answer, or null when the buffer is still too short to read.
 */
export function readWindow(buf, { ctx, ready, lastWord }) {
  if (buf.length < MIN_FRAMES) return null;
  const frames = buf.slice(-WINDOW);
  const lost = seen(frames) < MIN_SEEN;
  if (lost && lastWord) lastWord.needGone = false;
  return decideRead({ lost, ready, result: lost || !ready ? null : recognise(frames, ctx), lastWord });
}

/** True when a guess made at pendingAt (ms) is too old to still be offered at now (ms). */
export function pendingExpired(pendingAt, now) {
  return pendingAt != null && now - pendingAt > PENDING_MS;
}

/**
 * What one read of the camera window means.
 *   lost:     too few of the frames hold hands.
 *   ready:    the reader has recorded examples to compare with.
 *   result:   recognise() output for the window (ignored when lost or not ready).
 *   lastWord: {id, needGone} | null, the word just accepted; the same sign is not added again until the hands leave.
 * Returns {hands, accept, pending, unknown, notReady}: the new value of each. `pending` is the whole guess that
 * should now be offered, so null means "offer none"; a read that does not produce a guess never keeps an old one.
 *
 * Only a "Got it" commits a word, and only when no other sign is near it (result.sure). Anything less is a question
 * the person answers with a tap (AUDIT-r2 B2): "Close" is the Practice band for "nearly", not proof of a word. A sign
 * done backwards or held still lands in Close (eval/thresholds.mjs caps "Got it" under those), so it must never
 * become a caption by itself.
 *   Got it, sure                -> accept the word
 *   Got it or Close, a runner-up -> pending [best, runner-up]   "Was it A or B?"
 *   Close, no runner-up          -> pending [best]              "Was it A?"
 *   nothing inside its range     -> unknown                     "I don't know this sign yet"
 */
export function decideRead({ lost, ready, result, lastWord }) {
  const out = { hands: !lost, accept: null, pending: null, unknown: false, notReady: false };
  if (lost || !ready || !result) return out;
  if (result.state === 'not-ready') { out.notReady = true; return out; }
  const best = result.best;
  if (result.state !== 'ok' || !best) return out;
  if (best.band !== 'got' && best.band !== 'close') { out.unknown = true; return out; }
  const repeat = !!(lastWord && lastWord.id === best.signId && lastWord.needGone);
  if (best.band === 'got' && result.sure) {
    if (!repeat) out.accept = best.signId;
  } else if (result.second) {
    out.pending = [best.signId, result.second.signId];
  } else if (!repeat) {
    out.pending = [best.signId]; // the word just added, still held: do not ask about it again
  }
  return out;
}
