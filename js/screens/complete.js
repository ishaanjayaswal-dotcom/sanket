// PLACEHOLDER (lane S2 fills it): lesson complete as its own screen, #/complete/<lessonId>. Target: target-complete-*.
// The lesson screen already shows "Lesson done" at #/lesson/<id>/<2n>; S2 may move it here.
import { shell, placeholder } from '../ui/kit.js';

export const meta = { title: 'Lesson done', tab: 'learn' };

export function render(ctx) {
  return shell(ctx, { tab: 'learn', title: 'Lesson done', back: '#/', narrow: true, body: placeholder('The lesson summary', 'S2') });
}
