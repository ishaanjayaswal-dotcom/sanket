// One lesson end to end, driven by the address: #/lesson/<lessonId>/<step>
//   steps 0..n-1     watch each sign (clip, Slow, Play again, hand notes; camera signs offer "Try it on camera")
//   steps n..2n-1    quick check: which sign is this? (four word tiles with Hindi)
//   step 2n          lesson done: saves progress (learned, streak, minutes), shows the week and signs known
// Targets: target-watch-*, target-quiz-*, target-complete-* in docs/targets/.
// The camera step lives in js/screens/practice.js; it returns here through ?next=<address>.
import { focus, player, ic, esc, notes, checkTag, NOTES_SOURCE, week, andList, plural, emptyState } from '../ui/kit.js';
import { DAILY_GOAL_MINUTES } from '../engine/progress.js';

export const meta = { title: (ctx) => ctx.data.lessonById[ctx.params[0]]?.title || 'Lesson', tab: 'learn' };

// One lesson run in this tab: when it started and the quiz answers given. Kept in memory only.
const runs = {};
const runFor = (id) => (runs[id] ||= { started: Date.now(), answers: {}, saved: false });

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

function quiz(ctx, lesson, q) {
  const { data } = ctx;
  const run = runFor(lesson.id);
  const signId = lesson.signs[q];
  const sign = data.byId[signId];
  const picked = run.answers[q];
  const next = stepHref(lesson, lesson.signs.length + q + 1);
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

function done(ctx, lesson) {
  const { data, progress, today } = ctx;
  const run = runFor(lesson.id);
  if (!run.saved) {
    const minutes = Math.min(30, Math.max(1, Math.ceil((Date.now() - run.started) / 60000)));
    progress.markLearned(lesson.signs);
    progress.addMinutes(minutes, today);
    progress.touchStreak(today);
    run.saved = true;
    run.minutes = minutes;
  }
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
      <div class="stat"><span class="num">${run.minutes || 1} min</span><span>today: ${Math.min(mins, DAILY_GOAL_MINUTES)} of ${DAILY_GOAL_MINUTES}</span></div></div>
    <div class="card mt16">${week(progress.week(today))}<p class="mt12" style="font-family:var(--head);font-weight:600;font-size:18px">${plural(streak, 'day')} streak</p></div>
    <div class="label mt24">Signs you know now · ${known.length} of ${data.total}</div><div class="gloss mt8" style="justify-content:center">${known.map((s) => `<span class="gl">${esc(s.word)}</span>`).join('')}</div></div>`;
  const foot = `<a class="btn quiet" href="${stepHref(lesson, 0)}">Practise these again</a>${nextLesson
    ? `<a class="btn pri" href="${stepHref(nextLesson, 0)}">Next: ${esc(nextLesson.title)}${ic('arrow')}</a>`
    : `<a class="btn pri" href="#/">Back to Learn${ic('arrow')}</a>`}`;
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
  if (step === 0) runs[lesson.id] = { started: Date.now(), answers: {}, saved: false };
  const view = step < n ? watch(ctx, lesson, step) : step < total ? quiz(ctx, lesson, step - n) : done(ctx, lesson);
  return focus({ pct: (step / total) * 100, streak: progress.streakNow(today), body: view.body, foot: view.foot, footClass: view.footClass || '' });
}

export function mount(root, ctx) {
  const lesson = ctx.data.lessonById[ctx.params[0]];
  if (!lesson) return null;
  const onClick = (e) => {
    const b = e.target.closest('[data-answer]');
    if (!b || b.disabled) return;
    const step = parseInt(ctx.params[1] || '0', 10);
    runFor(lesson.id).answers[step - lesson.signs.length] = b.dataset.answer;
    // Re-render in place: the address stays the same, the answer is now shown.
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  };
  root.addEventListener('click', onClick);
  return () => root.removeEventListener('click', onClick);
}
