// Learn (home): continue card, the lesson path by unit, today's minutes, signs to practise again, who signs the clips.
// Target: docs/targets/target-home-desktop-light.png and target-home-phone-light.png.
import { shell, ic, esc, thumb, streakPill, signRow, bandTag, plural } from '../ui/kit.js';
import { DAILY_GOAL_MINUTES } from '../engine/progress.js';

export const meta = { title: 'Learn', tab: 'learn' };

/** Lesson state for this device: 'done' when every sign in it is learned. */
export function lessonStates(data, learned) {
  const done = (l) => l.signs.every((id) => learned.includes(id));
  const next = data.lessons.find((l) => !done(l)) || null;
  return { done, next };
}

const minutesFor = (lesson) => Math.max(2, Math.round(lesson.signs.length * 1));

export function render(ctx) {
  const { data, progress, today } = ctx;
  const p = progress.read();
  const { done, next } = lessonStates(data, p.learned);
  const nextUnitIdx = next ? data.units.findIndex((u) => u.lessons.includes(next.id)) : data.units.length;

  // Continue card
  const startSign = next ? data.byId[next.signs.find((id) => !p.learned.includes(id)) || next.signs[0]] : null;
  const unitNo = next ? nextUnitIdx + 1 : 0;
  const started = p.learned.length > 0;
  const hero = next
    ? `<section class="card hero">${thumb(startSign)}<div style="flex:1;min-width:0"><div class="label">${started ? 'Continue' : 'Start here'} · Unit ${unitNo}</div><h2>${esc(next.title)}</h2>
        <p class="muted small">${plural(next.signs.length, 'new sign')} · about ${minutesFor(next)} minutes</p></div>
        <a class="btn pri only-desk" href="#/lesson/${next.id}/0">${started ? 'Continue' : 'Start'}${ic('arrow')}</a></section>
       <a class="btn pri block only-phone mt12" href="#/lesson/${next.id}/0">${started ? 'Continue' : 'Start'}${ic('arrow')}</a>`
    : `<section class="card hero"><div style="flex:1"><div class="label">All lessons done</div><h2>You have been through all ${data.total} signs</h2>
        <p class="muted small">Watch them again any time in the Dictionary.</p></div><a class="btn quiet only-desk" href="#/dictionary">Dictionary${ic('arrow')}</a></section>
       <a class="btn quiet block only-phone mt12" href="#/dictionary">Dictionary${ic('arrow')}</a>`;

  // The path
  const path = data.units.map((u, ui) => {
    const lessons = u.lessons.map((id) => data.lessonById[id]);
    const nDone = lessons.filter(done).length;
    const nSigns = lessons.reduce((a, l) => a + l.signs.length, 0);
    if (ui > nextUnitIdx) {
      const words = lessons.flatMap((l) => l.signs.map((s) => data.byId[s].word));
      return `<div class="unit locked mt12"><div style="flex:1"><h2>Unit ${ui + 1} · ${esc(u.title)}</h2><p>${esc(words.join(', '))}</p></div>${ic('lock')}</div>`;
    }
    const nodes = lessons.map((l) => {
      const camIds = l.signs.filter((id) => data.byId[id].check === 'camera');
      const passed = camIds.filter((id) => p.results[id]?.band === 'got').length;
      const again = l.signs.filter((id) => p.results[id] && p.results[id].band !== 'got').length;
      if (done(l)) {
        const sub = again ? `Done · ${plural(again, 'sign')} to practise again` : camIds.length && passed === camIds.length ? 'Done · camera check passed' : 'Done';
        return `<a class="node" href="#/lesson/${l.id}/0"><span class="dot">${ic('check')}</span><div><b>${esc(l.title)}</b><small>${sub}</small></div></a>`;
      }
      if (next && l.id === next.id) {
        return `<a class="node now" href="#/lesson/${l.id}/0" aria-label="Up next: ${esc(l.title)}"><span class="dot">${ic('play')}</span><div><b>${esc(l.title)}</b><small>Up next · ${minutesFor(l)} minutes</small></div></a>`;
      }
      return `<div class="node lock" aria-disabled="true"><span class="dot">${ic('lock')}</span><div><b>${esc(l.title)}</b><small>${plural(l.signs.length, 'sign')} · opens after the lesson before</small></div></div>`;
    }).join('');
    return `<div class="unit${ui ? ' mt12' : ''}"><div style="flex:1"><h2>Unit ${ui + 1} · ${esc(u.title)}</h2><p>${plural(lessons.length, 'lesson')} · ${plural(nSigns, 'sign')} · ${nDone} done</p>
      <div class="bar" role="progressbar" aria-label="Unit ${ui + 1} progress" aria-valuenow="${Math.round((nDone / lessons.length) * 100)}" aria-valuemin="0" aria-valuemax="100"><i style="width:${(nDone / lessons.length) * 100}%"></i></div></div></div>
      <div class="nodes">${nodes}</div>`;
  }).join('');

  // Today
  const mins = progress.minutesOn(today);
  const pct = Math.min(100, Math.round((mins / DAILY_GOAL_MINUTES) * 100));
  const kept = p.streak.last === today;
  const todayCard = `<section class="card"><div class="row"><div class="ring" style="background:conic-gradient(var(--gold) 0 ${pct}%,var(--sunk2) ${pct}% 100%)"><b>${mins}</b></div>
    <div><div class="label">Today</div><h3 style="font-size:20px">${Math.min(mins, DAILY_GOAL_MINUTES)} of ${DAILY_GOAL_MINUTES} minutes</h3>
    <p class="muted small">${kept ? 'Your streak is safe today.' : 'Finish one lesson today to keep your streak.'}</p></div></div></section>`;

  // Practise again
  const again = progress.toPractise().filter((r) => data.byId[r.id]).slice(0, 4);
  const practise = `<section class="card"><div class="label">Practise again</div>${again.length
    ? `<div class="list">${again.map((r) => signRow(data.byId[r.id], `#/sign/${r.id}`, bandTag(r.band))).join('')}</div>`
    : `<p class="muted small mt8">${data.cameraCount ? 'Nothing yet. Signs the camera marks Close or Try again show up here.' : 'Nothing yet. The camera check is coming: for now, watch each clip and copy it.'}</p>`}</section>`;

  const body = `<div class="homecols"><div>${hero}<div class="path mt24">${path}</div></div>
    <aside class="grid">${todayCard}${practise}
      <section class="card"><div class="label">Who signs the clips</div><p class="mt8">Every clip is from the ISLRTC dictionary and is signed by a deaf signer.</p>
      <p class="muted small mt8">Sanket is free. No sign-up, no adverts. Your progress stays on this device.</p></section></aside></div>`;

  return shell(ctx, { tab: 'learn', title: 'Learn', body, right: streakPill(progress.streakNow(today)) });
}
