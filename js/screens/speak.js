// Speak to sign (#/speak): typed or spoken words become sign clips, one after another. Target: target-speak-*.
// A helper, not an interpreter. Exports createSigner() so face to face can reuse the clip player.
import { shell, player, wire, esc, ic, emptyState } from '../ui/kit.js';
import { gloss } from '../engine/gloss.js';
import { listenSupported, createListener } from '../engine/speech.js';

export const meta = { title: 'Speak to sign', tab: 'interpret' };

/** The two-way switch at the top of the Interpret screens. on: 0 = you speak, 1 = they sign. */
export const direction = (on) => `<div class="seg" role="tablist" aria-label="Direction">
  <button role="tab" aria-selected="${on === 0}" class="${on === 0 ? 'on' : ''}" data-go="#/speak">${ic('mic')}You speak, it signs</button>
  <button role="tab" aria-selected="${on === 1}" class="${on === 1 ? 'on' : ''}" data-go="#/interpret">${ic('hand')}They sign, it reads</button></div>`;

const GAP_TEXT = 1900; // ms a written-text card stays up before the next word
const GAP_CLIP = 450; // ms between the end of one clip and the next

/**
 * Plays a sentence as signs.
 * o: { stage (element for the clip), chips? (element for the word chips), signs (rows of signs.json), onItems?(items) }
 * Returns { run(sentence) -> items, goto(i), replayAll(), dispose(), items() }.
 */
export function createSigner({ stage, chips, signs, onItems }) {
  const byId = Object.fromEntries(signs.map((s) => [s.id, s]));
  let items = [];
  let idx = 0;
  let auto = false;
  let slow = false;
  let timer = null;
  let alive = true;

  const later = (fn, ms) => { clearTimeout(timer); timer = setTimeout(() => { if (alive) fn(); }, ms); };

  function paintChips() {
    if (!chips) return;
    chips.innerHTML = items.map((it, i) => `<button type="button" class="gl${it.signId ? '' : ' spell'}${i < idx ? ' done' : ''}${i === idx ? ' on' : ''}" data-i="${i}"${i === idx ? ' aria-current="true"' : ''}>${esc(it.word)}${it.signId ? '' : ' · as text'}</button>`).join('');
  }

  const navBtns = () => `<button class="vbtn round" data-prev aria-label="Previous sign"${idx === 0 ? ' disabled' : ''} style="margin-left:auto">${ic('left')}</button><button class="vbtn round" data-next aria-label="Next sign"${idx >= items.length - 1 ? ' disabled' : ''}>${ic('right')}</button>`;

  function advance() {
    if (idx < items.length - 1) { idx += 1; show(); } else { auto = false; paintChips(); }
  }

  function show() {
    clearTimeout(timer);
    paintChips();
    const it = items[idx];
    if (!it) { stage.innerHTML = ''; return; }
    const cap = `Sign ${idx + 1} of ${items.length} · ${it.word}`;
    const sign = it.signId ? byId[it.signId] : null;
    if (sign) {
      stage.innerHTML = player(sign, { cap, extra: navBtns() });
      wire(stage);
      const v = stage.querySelector('video');
      v.loop = false;
      v.addEventListener('ended', () => { if (auto) later(advance, GAP_CLIP); });
      v.addEventListener('error', () => { if (auto) later(advance, GAP_TEXT); });
      if (slow) stage.querySelector('[data-slow]').click();
    } else {
      stage.innerHTML = `<div class="video textcard" data-text-card><span class="vcap tag">${esc(cap)}</span>
        <div class="tc"><b>${esc(it.word)}</b><span>no sign for this word yet</span></div><div class="vctl">${navBtns()}</div></div>`;
      if (auto) later(advance, GAP_TEXT);
    }
  }

  const onClick = (e) => {
    const b = e.target.closest('[data-prev],[data-next],[data-slow]');
    if (b && stage.contains(b)) {
      if (b.hasAttribute('data-slow')) { slow = b.getAttribute('aria-pressed') === 'true'; return; }
      auto = false;
      idx = Math.max(0, Math.min(items.length - 1, idx + (b.hasAttribute('data-next') ? 1 : -1)));
      show();
    }
  };
  const onChip = (e) => {
    const c = e.target.closest('[data-i]');
    if (c) { auto = false; idx = Number(c.dataset.i); show(); }
  };
  stage.addEventListener('click', onClick);
  if (chips) chips.addEventListener('click', onChip);

  return {
    items: () => items,
    run(sentence) {
      items = gloss(sentence, signs);
      idx = 0;
      auto = items.length > 1;
      show();
      if (onItems) onItems(items);
      return items;
    },
    goto(i) { auto = false; idx = i; show(); },
    replayAll() { idx = 0; auto = items.length > 1; show(); },
    dispose() {
      alive = false;
      clearTimeout(timer);
      stage.removeEventListener('click', onClick);
      if (chips) chips.removeEventListener('click', onChip);
    },
  };
}

async function loadSentences() {
  try {
    const r = await fetch('js/data/sentences.json');
    if (!r.ok) return [];
    const list = await r.json();
    return Array.isArray(list) ? list.filter((s) => typeof s === 'string') : [];
  } catch { return []; }
}

export async function render(ctx) {
  const sentences = await loadSentences();
  const mic = listenSupported();
  const body = `${direction(0)}
  <div class="icols mt20"><div><div id="sp-stage" aria-live="polite">${emptyState({ icon: 'hand', title: 'Type a sentence to see it signed', text: 'Each word plays as a short clip, in sign order.' })}</div></div>
  <div class="grid"><section class="card"><div class="label">You said</div><p class="typed mt8" id="sp-said" data-said>Nothing yet</p>
    <form class="mt16" id="sp-form" autocomplete="off"><div class="field"><input id="sp-input" name="q" aria-label="Type a sentence" placeholder="${mic ? 'Type, or tap the mic' : 'Type a sentence'}" maxlength="200">${mic ? `<button type="button" class="iconbtn" id="sp-mic" aria-label="Speak" aria-pressed="false" style="background:var(--teal);color:#fff;border:0">${ic('mic')}</button>` : ''}</div>
      <div class="row mt12"><button class="btn pri sm" type="submit">${ic('play')}Sign it</button><button class="btn quiet sm" type="button" id="sp-all" hidden>${ic('replay')}Play all again</button></div></form>
    <p class="muted small mt12" id="sp-status" role="status"></p></section>
    <section class="card"><div class="label">In ISL order</div><div class="gloss mt12" id="sp-chips"><span class="muted small">The words show here.</span></div>
    <p class="muted small mt12">Question words go last in ISL. This is one simple rule, and a deaf signer has not checked it yet.</p>
    <p class="muted small mt8" id="sp-notext" role="status"></p></section>
    ${sentences.length ? `<section class="card"><div class="label">Try one</div><div class="chips mt12" id="sp-examples">${sentences.map((s) => `<button type="button" class="chip" data-sentence="${esc(s)}">${esc(s)}</button>`).join('')}</div></section>` : ''}
    <p class="muted small">${ic('info', 'width:16px;height:16px;vertical-align:-3px;margin-right:4px')}A helper, not an interpreter. For anything important, ask a human interpreter.</p></div></div>`;
  return shell(ctx, { tab: 'interpret', title: 'Interpret', body });
}

export function mount(root, ctx) {
  const $ = (id) => root.querySelector(`#${id}`);
  const stage = $('sp-stage');
  const signer = createSigner({
    stage, chips: $('sp-chips'), signs: ctx.data.signs,
    onItems: (items) => {
      const missing = items.filter((i) => !i.signId).map((i) => i.word);
      $('sp-all').hidden = items.length < 2;
      $('sp-notext').textContent = missing.length
        ? `No sign for ${missing.map((w) => `"${w}"`).join(', ')} yet, so ${missing.length === 1 ? 'it is' : 'they are'} shown as written text.` : '';
      if (!items.length) {
        $('sp-chips').innerHTML = '<span class="muted small">No words to sign. Try a longer sentence.</span>';
        stage.innerHTML = emptyState({ icon: 'hand', title: 'No words to sign', text: 'Sanket drops small words like "is" and "the". Try a sentence with more words.' });
      }
    },
  });
  const input = $('sp-input');
  const status = $('sp-status');
  const run = (text) => {
    const s = String(text || '').trim();
    if (!s) { status.textContent = 'Type or say a sentence first.'; return; }
    status.textContent = '';
    $('sp-said').textContent = s;
    signer.run(s);
  };

  const onSubmit = (e) => { e.preventDefault(); run(input.value); };
  const onClick = (e) => {
    const go = e.target.closest('[data-go]');
    if (go) { ctx.go(go.dataset.go); return; }
    const ex = e.target.closest('[data-sentence]');
    if (ex) { input.value = ex.dataset.sentence; run(ex.dataset.sentence); return; }
    if (e.target.closest('#sp-all')) signer.replayAll();
  };
  $('sp-form').addEventListener('submit', onSubmit);
  root.addEventListener('click', onClick);

  let listener = null;
  const micBtn = $('sp-mic');
  if (micBtn) {
    const setOn = (on) => { micBtn.setAttribute('aria-pressed', String(on)); micBtn.style.outline = on ? '3px solid var(--gold)' : ''; };
    listener = createListener({
      onText: (text, final) => { input.value = text; if (final) run(text); },
      onEnd: () => { setOn(false); if (status.textContent === 'Listening…') status.textContent = ''; },
      onError: (code) => {
        setOn(false);
        status.textContent = code === 'not-allowed' || code === 'service-not-allowed' ? 'The microphone is blocked. Type instead, or allow it in your browser settings.'
          : code === 'no-speech' ? 'I did not hear anything. Try again, or type.'
            : code === 'network' ? 'Speech to text needs internet. Type instead.' : 'Speech did not work. Type instead.';
      },
    });
    if (!listener) micBtn.hidden = true;
    micBtn.addEventListener('click', () => {
      if (micBtn.getAttribute('aria-pressed') === 'true') { listener.stop(); return; }
      status.textContent = 'Listening…'; setOn(true); listener.start();
    });
  }

  return () => {
    signer.dispose();
    if (listener) { try { listener.stop(); } catch { /* already stopped */ } }
    root.removeEventListener('click', onClick);
    $('sp-form')?.removeEventListener('submit', onSubmit);
  };
}
