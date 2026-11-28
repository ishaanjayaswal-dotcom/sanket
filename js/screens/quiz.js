// Quick check: which sign is this? Four word tiles, Hindi under each word. Target: target-quiz-*.
// Address #/quiz/<lessonId>/<question> (question 0..n-1, default 0). The same view runs inside the lesson flow
// (#/lesson/<id>/<n+q>), which imports quizView from here. After the last question it goes to #/complete/<lessonId>.
import { focus, player, ic, esc, emptyState } from '../ui/kit.js';

export const meta = { title: 'Quick check', tab: 'learn' };

// One lesson run in this tab: when it started and the quiz answers given. Kept in memory only.
export const runs = {};
export const runFor = (id) => (runs[id] ||= { started: Date.now(), answers: {}, saved: false });
export const freshRun = (id) => (runs[id] = { started: Date.now(), answers: {}, saved: false });

/** Stable shuffle so a quiz question looks the same after a re-render. */
function seeded(list, seed) {
  const out = [...list];
  let s = [...seed].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
  for (let i = out.length - 1; i > 0; i--) {
    s = (s * 1103515245 + 12345) >>> 0;
    const j = s % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Four choices for a question: the right sign plus three others, from this lesson first. */
export function choicesFor(data, lesson, signId) {
  const pool = lesson.signs.filter((id) => id !== signId);
  const extra = data.signs.map((s) => s.id).filter((id) => id !== signId && !pool.includes(id));
  const others = seeded(pool.length >= 3 ? pool : [...pool, ...extra], `${lesson.id}:${signId}`).slice(0, 3);
  return seeded([signId, ...others], `${signId}:${lesson.id}`);
}

/** Body and footer for question q of a lesson. `next` is where Continue and Skip go. */
export function quizView(ctx, lesson, q, next) {
  const { data } = ctx;
  const run = runFor(lesson.id);
  const signId = lesson.signs[q];
  const sign = data.byId[signId];
  const picked = run.answers[q];
  const tiles = choicesFor(data, lesson, signId).map((id) => {
    const s = data.byId[id];
    const cls = picked ? (id === signId ? ' right' : id === picked ? ' wrong' : '') : '';
    return `<button class="ans${cls}" data-answer="${esc(id)}" aria-pressed="${picked === id}"${picked ? ' disabled' : ''}>${esc(s.word)}<span class="hi">${esc(s.hindi)}</span></button>`;
  }).join('');
  const body = `<div class="two"><div>${player(sign, { cap: 'Which sign is this?', hideLabel: true })}</div>
    <div><div class="label">Quick check · ${q + 1} of ${lesson.signs.length}</div><h1 class="word sm" tabindex="-1">Which sign is this?</h1>
    <div class="answers mt20" role="group" aria-label="Choose a word">${tiles}</div></div></div>`;
  let foot; let footClass = '';
  if (!picked) {
    foot = `<span class="muted">Watch the clip, then pick a word.</span><a class="btn ghost" href="${next}">Skip</a>`;
  } else if (picked === signId) {
    footClass = 'good';
    foot = `<b class="foot-msg good" role="status">${ic('check')}Correct. That is ${esc(sign.word)}.</b><a class="btn good" href="${next}">Continue${ic('arrow')}</a>`;
  } else {
    footClass = 'bad';
    foot = `<b class="foot-msg bad" role="status">${ic('x')}Not quite. That is ${esc(sign.word)}.</b><a class="btn pri" href="${next}">Continue${ic('arrow')}</a>`;
  }
  return { body, foot, footClass };
}

/** Save the tapped answer for the question in the address and draw the screen again. */
export function answerHandler(root, getQuestion, progress) {
  const onClick = (e) => {
    const b = e.target.closest('[data-answer]');
    if (!b || b.disabled) return;
    const { lessonId, q, signId } = getQuestion();
    runFor(lessonId).answers[q] = b.dataset.answer;
    // A right answer is the only thing the quick check can show; watching or skipping never marks a sign as shown.
    if (progress && signId && b.dataset.answer === signId) progress.markShown([signId]);
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  };
  root.addEventListener('click', onClick);
  return () => root.removeEventListener('click', onClick);
}

const here = (ctx) => {
  const lesson = ctx.data.lessonById[ctx.params[0]];
  const q = Math.max(0, parseInt(ctx.params[1] || '0', 10) || 0);
  return { lesson, q };
};

export function render(ctx) {
  const { progress, today } = ctx;
  const { lesson, q } = here(ctx);
  if (!lesson || q >= lesson.signs.length) {
    return focus({ pct: 0, streak: progress.streakNow(today), foot: '', body: emptyState({ icon: 'book', title: 'No quick check here', text: 'This question does not exist.', action: '<a class="btn pri" href="#/">Back to Learn</a>' }) });
  }
  const n = lesson.signs.length;
  const next = q + 1 < n ? `#/quiz/${lesson.id}/${q + 1}` : `#/complete/${lesson.id}`;
  const view = quizView(ctx, lesson, q, next);
  return focus({ pct: ((n + q) / (2 * n)) * 100, streak: progress.streakNow(today), body: view.body, foot: view.foot, footClass: view.footClass });
}

export function mount(root, ctx) {
  const { lesson, q } = here(ctx);
  if (!lesson) return null;
  return answerHandler(root, () => ({ lessonId: lesson.id, q, signId: lesson.signs[q] }), ctx.progress);
}
