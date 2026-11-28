// One sign: the clip (replay, slow), facts, hand notes, and a way to try it on camera. #/sign/<signId>.
// Target: docs/targets/target-sign-*.png.
import { shell, ic, esc, player, notes, checkTag, emptyState, NOTES_SOURCE } from '../ui/kit.js';

export const meta = { title: (ctx) => ctx.data.byId[ctx.params[0]]?.word || 'Sign', tab: 'dictionary' };

const hands = (n) => (n === 2 ? 'Two hands' : 'One hand');

export function render(ctx) {
  const sign = ctx.data.byId[ctx.params[0]];
  if (!sign) {
    return shell(ctx, { tab: 'dictionary', title: 'Sign not found', back: '#/dictionary', narrow: true,
      body: emptyState({ icon: 'search', title: 'We have no sign with that address',
        text: `Sanket has ${ctx.data.total} signs. Search the dictionary to find the one you want.`,
        action: '<a class="btn pri sm" href="#/dictionary">Open the dictionary</a>' }) });
  }
  const cat = ctx.data.categories.find((c) => c.id === sign.category);
  const camera = sign.check === 'camera';
  const next = encodeURIComponent(`#/sign/${sign.id}`);
  const action = camera
    ? `<a class="btn pri" href="#/practice/${esc(sign.id)}?next=${next}">${ic('camera')}Try it on camera</a>`
    : '';
  const watchOnly = camera ? '' : `<p class="muted small mt12" data-watch-only>${ic('info', 'width:14px;height:14px;vertical-align:-2px;margin-right:6px')}The camera does not check this sign yet. Watch the clip and practise it with someone.</p>`;
  const body = `<div class="icols"><div>${player(sign)}
      <p class="muted small mt8">The clip is signed by a deaf signer in the ISLRTC dictionary.</p></div>
    <div><div class="hi" style="font-size:26px" lang="hi">${esc(sign.hindi)}</div>
      <div class="mt12"><div class="prop"><span>Category</span><span>${esc(cat ? cat.name : sign.category)}</span></div>
        <div class="prop"><span>Hands</span><span>${hands(sign.hands)}</span></div>
        <div class="prop"><span>Camera check</span><span>${checkTag(sign)}</span></div>
        <div class="prop"><span>Signed by</span><span>A deaf signer, ISLRTC dictionary</span></div></div>
      <div class="mt12">${notes(sign)}</div>
      <p class="muted small mt8">${NOTES_SOURCE}</p>
      ${watchOnly}
      <div class="row mt20" style="flex-wrap:wrap">${action}<a class="btn quiet" href="#/dictionary">${ic('search')}All signs</a></div></div></div>`;
  return shell(ctx, { tab: 'dictionary', title: esc(sign.word), back: '#/dictionary', body });
}
