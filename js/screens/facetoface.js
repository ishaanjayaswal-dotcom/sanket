// Face to face (#/facetoface): one device between two people. The far half (turned round on a phone) is for the
// person who does not sign: it shows what the camera read and takes a spoken or typed reply. The near half is for
// the signer: the reply as sign clips, and the camera. Each half is one direction. Target: target-facetoface-*.
import { esc, ic, emptyState } from '../ui/kit.js';
import { createSigner } from './speak.js';
import { createReader, loadReaderData, camView, paintCam, readerBody, wireReader } from './interpret.js';
import { listenSupported, createListener } from '../engine/speech.js';

export const meta = { title: 'Face to face', tab: 'interpret' };

export async function render() {
  const mic = listenSupported();
  return `<div class="split" id="f2f"><section class="half far" aria-label="The other person's side">
    <div class="label">They signed</div><div id="ff-read" class="ffread" aria-live="polite"></div>
    <form class="mt16" id="ff-form" autocomplete="off"><div class="field"><input id="ff-input" aria-label="Type a reply" placeholder="${mic ? 'Type a reply, or tap the mic' : 'Type a reply'}" maxlength="200">${mic ? `<button type="button" class="iconbtn" id="ff-mic" aria-label="Reply by voice" aria-pressed="false" style="background:var(--teal);color:#fff;border:0">${ic('mic')}</button>` : ''}</div>
      <div class="row mt12"><button class="btn pri sm" type="submit">${ic('play')}Sign my reply</button></div></form>
    <p class="muted small mt8" id="ff-status" role="status"></p></section>
  <div class="mid"><a class="iconbtn" href="#/interpret" aria-label="Close face to face">${ic('x')}</a><span class="tag teal">Face to face</span><button class="iconbtn" id="ff-flip" aria-label="Flip the two sides">${ic('flip')}</button></div>
  <section class="half near" aria-label="The signer's side"><h1 class="sr" tabindex="-1">Face to face</h1>
    <div class="nearcols"><div id="ff-stage">${emptyState({ icon: 'hand', title: 'Replies show here', text: 'Type or say a reply on the other side.' })}</div>${camView('', true)}</div>
    <p class="typed mt12" id="ff-said" aria-live="polite"></p><p class="muted small mt8" id="ff-notext"></p>
    <p class="muted small mt8">A helper, not an interpreter. For anything important, ask a human interpreter.</p></section></div>`;
}

export function mount(root, ctx) {
  const $ = (id) => root.querySelector(`#${id}`);
  const cam = root.querySelector('[data-cam]');
  const readEl = $('ff-read');
  const status = $('ff-status');
  const input = $('ff-input');
  let reader = null;
  let off = null;
  let dead = false;

  const signer = createSigner({
    stage: $('ff-stage'), signs: ctx.data.signs,
    onItems: (items) => {
      const missing = items.filter((i) => !i.signId).map((i) => i.word);
      $('ff-notext').textContent = missing.length ? `No sign for ${missing.map((w) => `"${w}"`).join(', ')} yet, so it is shown as written text.` : '';
      if (!items.length) $('ff-stage').innerHTML = emptyState({ icon: 'hand', title: 'No words to sign', text: 'Try a reply with more words.' });
    },
  });

  const paintAll = (s) => {
    readEl.innerHTML = readerBody(s, { byId: ctx.data.byId, compact: true });
    paintCam(cam, s);
  };
  loadReaderData(ctx).then((d) => {
    if (dead) return;
    reader = createReader({ video: cam.querySelector('video'), canvas: cam.querySelector('canvas'), signs: ctx.data.signs, templates: d.templates, thresholds: d.thresholds, onChange: paintAll });
    off = wireReader(root, reader, ctx.data.byId);
    paintAll(reader.state);
    reader.start();
  });

  const reply = (text) => {
    const s = String(text || '').trim();
    if (!s) { status.textContent = 'Type or say a reply first.'; return; }
    status.textContent = '';
    $('ff-said').textContent = `"${s}"`;
    signer.run(s);
  };
  const onSubmit = (e) => { e.preventDefault(); reply(input.value); };
  $('ff-form').addEventListener('submit', onSubmit);
  const onFlip = () => $('f2f').classList.toggle('swap');
  $('ff-flip').addEventListener('click', onFlip);

  let listener = null;
  const micBtn = $('ff-mic');
  if (micBtn) {
    const setOn = (on) => { micBtn.setAttribute('aria-pressed', String(on)); micBtn.style.outline = on ? '3px solid var(--gold)' : ''; };
    listener = createListener({
      onText: (text, final) => { input.value = text; if (final) reply(text); },
      onEnd: () => setOn(false),
      onError: (code) => {
        setOn(false);
        status.textContent = code === 'not-allowed' || code === 'service-not-allowed' ? 'The microphone is blocked. Type your reply instead.' : 'Speech did not work. Type your reply instead.';
      },
    });
    if (!listener) micBtn.hidden = true;
    micBtn.addEventListener('click', () => {
      if (micBtn.getAttribute('aria-pressed') === 'true') { listener.stop(); return; }
      status.textContent = 'Listening…'; setOn(true); listener.start();
    });
  }

  return () => {
    dead = true;
    signer.dispose();
    if (listener) { try { listener.stop(); } catch { /* already stopped */ } }
    if (off) off();
    if (reader) reader.dispose();
    $('ff-form')?.removeEventListener('submit', onSubmit);
    try { window.speechSynthesis && window.speechSynthesis.cancel(); } catch { /* nothing speaking */ }
  };
}
