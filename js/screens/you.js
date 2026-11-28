// PLACEHOLDER (lane S5 fills it): You tab, streak, minutes, signs known, reset progress, #/you. Target: target-you-*.
// Read everything from ctx.progress (read, week, streakNow, minutesOn, toPractise, reset).
import { shell, placeholder } from '../ui/kit.js';

export const meta = { title: 'You', tab: 'you' };

export function render(ctx) {
  return shell(ctx, { tab: 'you', title: 'You', body: placeholder('Your progress page', 'S5') });
}
