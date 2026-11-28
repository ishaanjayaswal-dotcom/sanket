// Dictionary: search every sign (word, Hindi, aliases), category chips, a card per sign marked Camera check or Watch only.
// Address: #/dictionary?q=<text>&cat=<category id>. Target: docs/targets/target-dictionary-*.png.
import { shell, ic, esc, signcard, plural } from '../ui/kit.js';

export const meta = { title: 'Dictionary', tab: 'dictionary' };

/** The 10,000-sign dictionary the clips come from (ISLRTC's own site). Opens outside Sanket. */
export const ISLRTC_DICTIONARY = 'https://indiansignlanguage.org/';

const norm = (s) => String(s ?? '').toLowerCase().normalize('NFC').trim();

/** Does a sign match the search text? Word, Hindi and aliases; every typed word must appear somewhere. */
export function matches(sign, q) {
  const text = norm(q);
  if (!text) return true;
  const hay = [sign.word, sign.hindi, ...(sign.aliases || [])].map(norm);
  return text.split(/\s+/).every((part) => hay.some((h) => h.includes(part)));
}

/** Signs that pass the search and the category, in the order of the data. */
export function filterSigns(data, q, cat) {
  return data.signs.filter((s) => (!cat || s.category === cat) && matches(s, q));
}

function results(ctx, q, cat) {
  const { data } = ctx;
  const found = filterSigns(data, q, cat);
  if (!found.length) {
    const what = q ? `No sign for "${esc(q)}" yet` : 'No signs in this group yet';
    return `<div class="emptybox mt24" data-state="missing"><h2 style="font-size:24px">${what}</h2>
      <p class="muted mt8">Sanket has ${data.total} signs so far. The government ISLRTC dictionary has 10,000, signed by deaf signers.</p>
      <div class="row mt20" style="justify-content:center;flex-wrap:wrap"><a class="btn pri" href="${ISLRTC_DICTIONARY}" target="_blank" rel="noopener noreferrer">Look it up in the ISLRTC dictionary${ic('arrow')}</a>
      <a class="btn quiet" href="#/dictionary" data-all>See all ${data.total} signs</a></div>
      <p class="muted small mt16">Sanket does not spell words letter by letter yet. It has no letter clips.</p></div>`;
  }
  const groups = data.categories.map((c) => [c, found.filter((s) => s.category === c.id)]).filter(([, list]) => list.length);
  return `<p class="sr" role="status" aria-live="polite" data-count>${plural(found.length, 'sign')} shown</p>`
    + groups.map(([c, list]) => `<h2 class="group">${esc(c.name)}</h2><div class="cards3">${list.map(signcard).join('')}</div>`).join('');
}

export function render(ctx) {
  const q = ctx.query.get('q') || '';
  const cat = ctx.data.categories.some((c) => c.id === ctx.query.get('cat')) ? ctx.query.get('cat') : '';
  const chips = [{ id: '', name: 'All' }, ...ctx.data.categories]
    .map((c) => `<button class="chip${c.id === cat ? ' on' : ''}" data-cat="${esc(c.id)}" aria-pressed="${c.id === cat}">${esc(c.name)}</button>`).join('');
  const body = `<div class="field">${ic('search')}<input type="text" inputmode="search" aria-label="Search signs" placeholder="Search ${ctx.data.total} signs" value="${esc(q)}" data-q autocomplete="off" enterkeyhint="search"></div>
    <div class="chips scroll mt16" role="group" aria-label="Groups">${chips}</div>
    <div data-results>${results(ctx, q, cat)}</div>`;
  return shell(ctx, { tab: 'dictionary', title: 'Dictionary', body });
}

export function mount(root, ctx) {
  const input = root.querySelector('[data-q]');
  const box = root.querySelector('[data-results]');
  let cat = root.querySelector('.chip.on')?.dataset.cat || '';

  const draw = () => {
    const q = input.value;
    box.innerHTML = results(ctx, q, cat);
    root.querySelectorAll('.chip').forEach((c) => { const on = c.dataset.cat === cat; c.classList.toggle('on', on); c.setAttribute('aria-pressed', String(on)); });
    // Keep the address in step so a refresh or a shared link shows the same list, without re-rendering the page.
    const qs = new URLSearchParams();
    if (q.trim()) qs.set('q', q.trim());
    if (cat) qs.set('cat', cat);
    try { history.replaceState(null, '', `#/dictionary${qs.toString() ? `?${qs}` : ''}`); } catch { /* the list still works */ }
  };

  const onInput = () => draw();
  const onClick = (e) => {
    const chip = e.target.closest('.chip');
    if (chip) { cat = chip.dataset.cat; draw(); return; }
    if (e.target.closest('[data-all]')) { e.preventDefault(); input.value = ''; cat = ''; draw(); input.focus(); }
  };
  input.addEventListener('input', onInput);
  root.addEventListener('click', onClick);
  return () => { input.removeEventListener('input', onInput); root.removeEventListener('click', onClick); };
}
