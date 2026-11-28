// PLACEHOLDER (lane S3 fills it): camera practice for one sign. Target: target-practice-*.
// Address: #/practice/<signId>?next=<encoded address to go back to, e.g. #/lesson/l1/1>
// When the camera check ends, save the band with ctx.progress.setResult(signId, 'got'|'close'|'again')
// and send the learner to ctx.query.get('next') (or #/sign/<id> when there is no next).
import { focus, placeholder, esc, ic } from '../ui/kit.js';

export const meta = { title: (ctx) => `Practise ${ctx.data.byId[ctx.params[0]]?.word || ''}`.trim(), tab: 'learn' };

export function render(ctx) {
  const next = ctx.query.get('next') || '#/';
  const back = next.startsWith('#') ? next : '#/';
  return focus({
    pct: 0, close: back, streak: ctx.progress.streakNow(ctx.today),
    body: `<h1 class="sr" tabindex="-1">Camera practice</h1>${placeholder('Camera practice', 'S3')}`,
    foot: `<span class="muted small">The camera check is not built yet.</span><a class="btn pri" href="${esc(back)}">Continue lesson${ic('arrow')}</a>`,
  });
}
