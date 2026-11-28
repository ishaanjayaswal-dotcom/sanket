// PLACEHOLDER (lane S4 fills it): speech or typing to sign clips, #/speak. Target: target-speak-*.
import { shell, placeholder } from '../ui/kit.js';

export const meta = { title: 'Speak to sign', tab: 'interpret' };

export function render(ctx) {
  return shell(ctx, { tab: 'interpret', title: 'Speak to sign', back: '#/interpret', body: placeholder('Speak to sign', 'S4') });
}
