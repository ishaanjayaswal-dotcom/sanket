// How the camera check works: plain words, what it cannot do, the test table (from js/data/results.json), credits.
// Target: docs/targets/target-limits-*.png. Counts come from ctx.data, test numbers only from results.json.
import { shell, ic, esc, emptyState } from '../ui/kit.js';

export const meta = { title: 'How the camera check works', tab: 'you' };

const ISLRTC_DICTIONARY = 'https://islrtc.nic.in/';

/** Read the test table. null on any failure, so the page can still show the words. */
async function loadResults() {
  try {
    const r = await fetch('js/data/results.json', { cache: 'no-store' });
    if (!r.ok) return null;
    const j = await r.json();
    return j && Array.isArray(j.rows) ? j : null;
  } catch { return null; }
}

/** A result cell: "Not run yet" until a real measured value exists. */
export const resultCell = (measured, row) => (measured && row.result != null && row.result !== ''
  ? `<b>${esc(row.result)}</b>` : '<span class="tag">Not run yet</span>');

/**
 * What the examples are, from the data: no number of people unless every sign has at least two. `people` is the
 * fewest people behind any one sign, so "at least N" is true of each sign even when coverage is uneven.
 */
export function examplesText({ cameraCount, people }) {
  if (!cameraCount) return 'Recorded examples are not ready yet, so the camera does not check any sign for now.';
  return people >= 2 ? `Recordings of each sign from at least ${people} people.` : 'Recorded examples of each sign.';
}

export async function render(ctx) {
  const { cameraCount, total } = ctx.data;
  const can = cameraCount
    ? [`Check ${cameraCount} of the ${total} signs`, 'Tell you which finger or hand is off', 'Say "I can\'t see your hands" instead of marking you wrong', 'Work with the video never leaving this device']
    : [`Show all ${total} signs as clips from deaf signers`, 'Play each clip slowly, as many times as you like', 'Keep your progress on this device, with no account', 'Work with the video never leaving this device'];
  const results = await loadResults();
  const table = results
    ? `<table class="t mt8"><thead><tr><th>Test</th><th class="r">Target</th><th class="r">Result</th></tr></thead><tbody>
        ${results.rows.map((row) => `<tr><td>${esc(row.test)}</td><td class="r">${esc(row.target)}</td><td class="r">${resultCell(results.measured, row)}</td></tr>`).join('')}</tbody></table>`
    : emptyState({ icon: 'alert', title: 'The test table did not load', text: 'Check your connection and open this page again.' });

  const body = `<div class="steps">
      <div class="step"><span class="n">1</span><b>Finds your hands</b><p>21 points on each hand, found inside your browser.</p></div>
      <div class="step"><span class="n">2</span><b>Tidies the points</b><p>A small hand far away and a big hand close up look the same.</p></div>
      <div class="step"><span class="n">3</span><b>Compares with examples</b><p>${esc(examplesText(ctx.data))}</p></div>
      <div class="step"><span class="n">4</span><b>Answers in 3 bands</b><p>Got it, Close with one tip, or Try again.</p></div></div>
    <section class="card mt16"><div class="label">What stays on your device</div>
      <p class="mt8">The camera sees your hands as points, not as a picture. The points are worked out in your browser on this device. No video, no photo and no hand points are sent anywhere. Your progress is saved on this device only. To work, the app downloads its fonts and the hand finder (about 10 MB) from Google and jsDelivr. Like any web download, those requests show them your device's internet address and browser; nothing from your camera and none of your progress goes to them, and the hand finder's own usage report to Google is blocked.</p></section>
    <div class="yn mt16"><section class="card"><div class="label">It can</div><ul>${can.map((t) => `<li>${esc(t)}</li>`).join('')}</ul></section>
      <section class="card"><div class="label">It cannot yet</div><ul><li>See your face or body, which are part of a sign</li><li>Follow fast two-hand signs, where the hands touch or cross</li><li>Check letters, because there are no letter clips</li><li>Read sentences or signs it was not shown</li><li>Replace a human interpreter</li></ul></section></div>
    <section class="card mt16"><div class="label">Our tests</div>${table}
      <p class="muted small mt12">A result shows here only after a real run. Until then it says "Not run yet".</p></section>
    <section class="card mt16" id="credits"><div class="label">Credits</div>
      <p class="mt8">Every sign clip is from the Indian Sign Language Research and Training Centre (ISLRTC) dictionary, published by the Government of India, and signed by deaf signers. Sanket is free, with no adverts, and credits ISLRTC.</p>
      <p class="muted small mt8">Hand points are found with MediaPipe Hand Landmarker (Google, Apache 2.0). The hand notes were written from the clips and a deaf signer has not checked them yet.</p>
      <div class="mt12"><a class="btn quiet sm" href="${ISLRTC_DICTIONARY}" target="_blank" rel="noopener noreferrer">The ISLRTC dictionary${ic('arrow')}</a></div></section>`;
  return shell(ctx, { tab: 'you', title: 'The camera check', back: '#/you', body });
}
