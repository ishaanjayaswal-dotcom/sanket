// One lesson end to end, driven by the address: #/lesson/<lessonId>/<step>
//   steps 0..n-1     watch each sign (clip, Slow, Play again, hand notes; camera signs offer "Try it on camera")
//   steps n..2n-1    quick check: which sign is this? (view and answers live in quiz.js)
//   step 2n          lesson done: saves progress (learned, streak, minutes), the view lives in complete.js
// Targets: target-watch-*, target-quiz-*, target-complete-* in docs/targets/.
// The camera step lives in js/screens/practice.js; it returns here through ?next=<address>.
import { focus, player, ic, esc, notes, checkTag, NOTES_SOURCE, emptyState } from '../ui/kit.js';
import { quizView, answerHandler, freshRun } from './quiz.js';
import { doneView } from './complete.js';

export { choicesFor } from './quiz.js';

export const meta = { title: (ctx) => ctx.data.lessonById[ctx.params[0]]?.title || 'Lesson', tab: 'learn' };

const stepHref = (lesson, step) => `#/lesson/${lesson.id}/${step}`;

function watch(ctx, lesson, i) {
  const { data } = ctx;
  const sign = data.byId[lesson.signs[i]];
  const n = lesson.signs.length;
  const next = stepHref(lesson, i + 1);
  const body = `<div class="two"><div>${player(sign)}</div>
    <div><div class="label">New sign · ${i + 1} of ${n}</div><h1 class="word" tabindex="-1">${esc(sign.word)}</h1><div class="hi">${esc(sign.hindi)}</div>
      <div class="chips mt12">${checkTag(sign)}<span class="tag">${sign.hands === 2 ? 'Two hands' : 'One hand'}</span></div>
      <div class="mt12">${notes(sign)}</div><p class="muted small mt8">${NOTES_SOURCE}</p></div></div>`;
  const foot = sign.check === 'camera'
    ? `<a class="btn ghost" href="${next}">I can't use my camera now</a><a class="btn pri" href="#/practice/${sign.id}?next=${encodeURIComponent(next)}">Try it on camera${ic('arrow')}</a>`
    : `<span class="muted small">The camera does not check this sign yet. Copy it with the clip.</span><a class="btn pri" href="${next}">${i + 1 < n ? 'Next sign' : 'Quick check'}${ic('arrow')}</a>`;
  return { body, foot };
}

export function render(ctx) {
  const { data, progress, today } = ctx;
  const lesson = data.lessonById[ctx.params[0]];
  if (!lesson) {
    return focus({ pct: 0, streak: progress.streakNow(today), body: emptyState({ icon: 'book', title: 'No lesson here', text: 'This lesson does not exist.', action: '<a class="btn pri" href="#/">Back to Learn</a>' }), foot: '' });
  }
  const n = lesson.signs.length;
  const total = 2 * n;
  const step = Math.min(total, Math.max(0, parseInt(ctx.params[1] || '0', 10) || 0));
  if (step === 0) freshRun(lesson.id);
  const view = step < n ? watch(ctx, lesson, step)
    : step < total ? quizView(ctx, lesson, step - n, stepHref(lesson, step + 1))
      : doneView(ctx, lesson);
  return focus({ pct: (step / total) * 100, streak: progress.streakNow(today), body: view.body, foot: view.foot, footClass: view.footClass || '' });
}

export function mount(root, ctx) {
  const lesson = ctx.data.lessonById[ctx.params[0]];
  if (!lesson) return null;
  return answerHandler(root, () => {
    const q = (parseInt(ctx.params[1] || '0', 10) || 0) - lesson.signs.length;
    return { lessonId: lesson.id, q, signId: lesson.signs[q] };
  }, ctx.progress);
}
