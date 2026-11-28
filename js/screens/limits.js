// PLACEHOLDER (lane S5 fills it): how the camera check works and what it cannot do, #/limits. Target: target-limits-*.
// Counts come from ctx.data.cameraCount and ctx.data.total, never typed.
import { shell, placeholder } from '../ui/kit.js';

export const meta = { title: 'How it works', tab: 'learn' };

export function render(ctx) {
  return shell(ctx, { tab: 'learn', title: 'How it works', back: '#/', narrow: true, body: placeholder('How the camera check works', 'S5') });
}
