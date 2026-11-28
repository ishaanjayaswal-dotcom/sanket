// PLACEHOLDER (lane S5 fills it): one sign's page, #/sign/<signId>. Target: target-sign-*.
// Use kit.player(sign), kit.notes(sign), kit.checkTag(sign); "Practise" goes to #/practice/<id>?next=#/sign/<id>.
import { shell, placeholder } from '../ui/kit.js';

export const meta = { title: (ctx) => ctx.data.byId[ctx.params[0]]?.word || 'Sign', tab: 'dictionary' };

export function render(ctx) {
  const sign = ctx.data.byId[ctx.params[0]];
  return shell(ctx, { tab: 'dictionary', title: sign ? sign.word : 'Sign', back: '#/dictionary', body: placeholder('This sign page', 'S5') });
}
