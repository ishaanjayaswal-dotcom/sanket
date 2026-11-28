// PLACEHOLDER (lane S5 fills it): Dictionary tab, search and browse every sign, #/dictionary?q=<text>&cat=<category>. Target: target-dictionary-*.
// Use kit.signcard(sign) for the grid; categories are ctx.data.categories; counts come from ctx.data.
import { shell, placeholder } from '../ui/kit.js';

export const meta = { title: 'Dictionary', tab: 'dictionary' };

export function render(ctx) {
  return shell(ctx, { tab: 'dictionary', title: 'Dictionary', body: placeholder('The dictionary', 'S5') });
}
