// Lesson done: the three facts, the week dots, the streak and the signs you know. Target: target-complete-*.
// Address #/complete/<lessonId>. The first visit after a lesson saves it (learned, minutes, streak). Opening the
// page again (reload, back button) only shows it and saves nothing, so minutes never count twice.
import { focus, ic, esc, week, andList, plural, emptyState } from '../ui/kit.js';
import { DAILY_GOAL_MINUTES } from '../engine/progress.js';
import { runs } from './quiz.js';

export const meta = { title: 'Lesson done', tab: 'learn' };

/** Save the finished lesson once per run. Returns the minutes this run took (0 when nothing was saved now). */
export function saveRun(ctx, lesson) {
  const run = runs[lesson.id];
  if (!run || run.saved) return run?.minutes || 0;
  const { progress, today } = ctx;
  const minutes = Math.min(30, Math.max(1, Math.ceil((Date.now() - run.started) / 60000)));
  progress.markLearned(lesson.signs);
  progress.addMinutes(minutes, today);
  progress.touchStreak(today);
  run.saved = true;
  run.minutes = minutes;
  return minutes;
}

export function doneView(ctx, lesson) {
  const { data, progress, today } = ctx;
  const minutesRun = saveRun(ctx, lesson);
  const run = runs[lesson.id] || { answers: {} };
  const p = progress.read();
  const words = lesson.signs.map((id) => data.byId[id].word);
  const camIds = lesson.signs.filter((id) => data.byId[id].check === 'camera');
  const passed = camIds.filter((id) => p.results[id]?.band === 'got').length;
  const answered = Object.keys(run.answers).length;
  const right = Object.entries(run.answers).filter(([q, a]) => lesson.signs[q] === a).length;
  const second = camIds.length
    ? `<div class="stat"><span class="num">${passed} of ${camIds.length}</span><span>camera checks passed</span></div>`
    : `<div class="stat"><span class="num">${right} of ${answered}</span><span>quick check right</span></div>`;
  const mins = progress.minutesOn(today);
  const streak = progress.streakNow(today);
  const known = p.learned.map((id) => data.byId[id]).filter(Boolean);
  const idx = data.lessons.findIndex((l) => l.id === lesson.id);
  const nextLesson = data.lessons[idx + 1];
  const body = `<div class="center" style="max-width:560px;margin:8px auto 0">
    <div class="done-badge"><i>${ic('check')}</i></div><h1 class="word" tabindex="-1">Lesson done</h1><p class="muted" style="font-size:17px">You can now sign ${esc(andList(words))}.</p>
    <div class="stats mt24"><div class="stat"><span class="num">${lesson.signs.length}</span><span>new signs</span></div>${second}
      <div class="stat"><span class="num">${minutesRun || Math.min(mins, DAILY_GOAL_MINUTES)} min</span><span>today: ${Math.min(mins, DAILY_GOAL_MINUTES)} of ${DAILY_GOAL_MINUTES}</span></div></div>
    <div class="card mt16">${week(progress.week(today))}<p class="mt12" style="font-family:var(--head);font-weight:600;font-size:18px">${plural(streak, 'day')} streak</p></div>
    <div class="label mt24">Signs you know now · ${known.length} of ${data.total}</div><div class="gloss mt8" style="justify-content:center">${known.map((s) => `<span class="gl">${esc(s.word)}</span>`).join('')}</div></div>`;
  const foot = `<a class="btn quiet" href="#/lesson/${lesson.id}/0">Practise these again</a>${nextLesson
    ? `<a class="btn pri" href="#/lesson/${nextLesson.id}/0">Next: ${esc(nextLesson.title)}${ic('arrow')}</a>`
    : `<a class="btn pri" href="#/">Back to Learn${ic('arrow')}</a>`}`;
  return { body, foot };
}

export function render(ctx) {
  const { data, progress, today } = ctx;
  const lesson = data.lessonById[ctx.params[0]];
  if (!lesson) {
    return focus({ pct: 0, streak: progress.streakNow(today), foot: '', body: emptyState({ icon: 'book', title: 'No lesson here', text: 'This lesson does not exist.', action: '<a class="btn pri" href="#/">Back to Learn</a>' }) });
  }
  const view = doneView(ctx, lesson);
  return focus({ pct: 100, streak: progress.streakNow(today), body: view.body, foot: view.foot });
}
