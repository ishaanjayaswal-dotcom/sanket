// The reader's decision, as plain functions with no browser in them (so `node --test` can run them).
// The camera reader (js/screens/interpret.js) calls these every half second on the last frames it saw.
//
// A "guess" is the question "Was it A or B?". It is only worth answering while the camera still sees what it
// asked about, so it has an explicit lifetime: it is replaced or cleared by every later read, it ends when the
// hands are lost, a different sign appears, the camera stops or flips, and it runs out after PENDING_MS unrefreshed.

export const PENDING_MS = 8000;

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
 */
export function decideRead({ lost, ready, result, lastWord }) {
  const out = { hands: !lost, accept: null, pending: null, unknown: false, notReady: false };
  if (lost || !ready || !result) return out;
  if (result.state === 'not-ready') { out.notReady = true; return out; }
  const best = result.best;
  if (result.state !== 'ok' || !best) return out;
  const repeat = !!(lastWord && lastWord.id === best.signId && lastWord.needGone);
  if (result.sure) {
    if (!repeat) out.accept = best.signId;
  } else if (best.band !== 'again' && result.second) {
    out.pending = [best.signId, result.second.signId];
  } else if (best.band !== 'again') {
    if (!repeat) out.accept = best.signId;
  } else {
    out.unknown = true;
  }
  return out;
}
