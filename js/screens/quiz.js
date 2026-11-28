// PLACEHOLDER (lane S2 fills it): the quick check as its own screen, #/quiz/<lessonId>. Target: target-quiz-*.
// The lesson screen already runs a quick check inside #/lesson/<id>/<step>; S2 may move it here.
import { shell, placeholder } from '../ui/kit.js';

export const meta = { title: 'Quick check', tab: 'learn' };

export function render(ctx) {
  return shell(ctx, { tab: 'learn', title: 'Quick check', back: '#/', narrow: true, body: placeholder('The quick check', 'S2') });
}
