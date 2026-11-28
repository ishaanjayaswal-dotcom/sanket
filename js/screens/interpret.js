// PLACEHOLDER (lane S4 fills it): Interpret tab, signs to words with the camera, #/interpret. Target: target-interpret-*.
import { shell, placeholder } from '../ui/kit.js';

export const meta = { title: 'Interpret', tab: 'interpret' };

export function render(ctx) {
  return shell(ctx, { tab: 'interpret', title: 'Interpret', body: placeholder('Interpret', 'S4') });
}
