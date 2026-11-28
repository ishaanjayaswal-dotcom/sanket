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
  // "New" means not covered before this run. Counted now, before the lesson is marked, and kept for later views.
  const before = progress.read().learned;
  run.newSigns = lesson.signs.filter((id) => !before.includes(id)).length;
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
  const wordOf = (id) => data.byId[id].word;
  // Covered = this lesson was gone through. Checked = the quick check was right or the camera said Got it.
  const coveredHere = lesson.signs.filter((id) => p.learned.includes(id));
  const checkedHere = lesson.signs.filter((id) => p.shown.includes(id));
  const newSigns = run.newSigns ?? 0;
  const mins = progress.minutesOn(today);
  const streak = progress.streakNow(today);
  const covered = p.learned.map((id) => data.byId[id]).filter(Boolean);
  const checkedAll = p.shown.filter((id) => data.byId[id]);
  const idx = data.lessons.findIndex((l) => l.id === lesson.id);
  const nextLesson = data.lessons[idx + 1];
  const intro = coveredHere.length
    ? `You went through ${esc(andList(coveredHere.map(wordOf)))}.`
    : 'Nothing is saved for this lesson on this device yet.';
  const how = data.cameraCount ? 'the quick check or the camera' : 'the quick check';
  const checkedLine = checkedHere.length
    ? `Checked: ${esc(andList(checkedHere.map(wordOf)))}.${checkedHere.length < lesson.signs.length ? ` Not checked yet: ${esc(andList(lesson.signs.filter((id) => !checkedHere.includes(id)).map(wordOf)))}.` : ''}`
    : `None of these signs is checked yet. Get one right in ${how} to check it.`;
  const body = `<div class="center" style="max-width:560px;margin:8px auto 0">
    <div class="done-badge"><i>${ic('check')}</i></div><h1 class="word" tabindex="-1">Lesson done</h1><p class="muted" style="font-size:17px" data-covered>${intro}</p>
    <p class="muted small mt8" data-checked>${checkedLine}</p>
    <div class="stats mt24"><div class="stat" data-stat="new"><span class="num">${newSigns}</span><span>new ${newSigns === 1 ? 'sign' : 'signs'}</span></div>
      <div class="stat" data-stat="checked"><span class="num">${checkedHere.length} of ${lesson.signs.length}</span><span>signs checked</span></div>
      <div class="stat"><span class="num">${minutesRun || Math.min(mins, DAILY_GOAL_MINUTES)} min</span><span>today: ${Math.min(mins, DAILY_GOAL_MINUTES)} of ${DAILY_GOAL_MINUTES}</span></div></div>
    <div class="card mt16">${week(progress.week(today))}<p class="mt12" style="font-family:var(--head);font-weight:600;font-size:18px">${plural(streak, 'day')} streak</p></div>
    <div class="label mt24">Signs covered · ${covered.length} of ${data.total}</div><div class="gloss mt8" style="justify-content:center">${covered.map((s) => `<span class="gl">${esc(s.word)}</span>`).join('')}</div>
    <p class="muted small mt12" data-checked-all>Checked so far: ${checkedAll.length} of ${data.total}.</p></div>`;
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
