// You: streak, minutes this week, signs learned, camera checks passed, the practise-again list, reset. #/you.
// Target: docs/targets/target-you-*.png. Everything is read from ctx.progress (this device only).
import { shell, ic, esc, week, streakPill, signRow, bandTag, emptyState } from '../ui/kit.js';

export const meta = { title: 'You', tab: 'you' };

export function render(ctx) {
  const { data, progress, today } = ctx;
  const p = progress.read();
  const days = progress.week(today);
  const minutes = days.reduce((a, d) => a + (p.minutes[d.day] || 0), 0);
  const camIds = new Set(data.cameraSigns.map((s) => s.id));
  const passed = Object.entries(p.results).filter(([id, r]) => camIds.has(id) && r && r.band === 'got').length;
  const again = progress.toPractise().filter((r) => data.byId[r.id]);
  const streak = progress.streakNow(today);

  const list = again.length
    ? `<div class="list">${again.map((r) => signRow(data.byId[r.id], `#/sign/${r.id}`, bandTag(r.band))).join('')}</div>`
    : emptyState({ icon: 'check', title: 'Nothing to practise again',
      text: 'Signs you get Close or Try again on in the camera check show up here.' });

  const body = `<div class="homecols"><div class="grid">
      <div class="stats"><div class="stat"><span class="num" data-stat="learned">${p.learned.length} of ${data.total}</span><span>signs covered</span></div>
        ${data.cameraCount
    ? `<div class="stat"><span class="num" data-stat="passed">${passed} of ${data.cameraCount}</span><span>camera checks passed</span></div>`
    : `<div class="stat"><span class="num" data-stat="shown">${p.shown.filter((id) => data.byId[id]).length} of ${data.total}</span><span>signs checked</span></div>`}
        <div class="stat"><span class="num" data-stat="minutes">${minutes} min</span><span>this week</span></div></div>
      <section class="card"><div class="label">This week</div><div class="mt12">${week(days)}</div>
        <p class="muted small mt12" data-streak>${streak ? `${streak} ${streak === 1 ? 'day' : 'days'} in a row` : 'No streak yet. Finish a lesson today to start one.'}</p></section>
      <section class="card"><div class="label">Practise again</div>${list}</section></div>
    <aside class="grid"><section class="card" data-credits><div class="label">Credits</div>
        <p class="mt8">Every sign clip is from the <a href="https://islrtc.nic.in/" target="_blank" rel="noopener noreferrer">ISLRTC dictionary</a>, published by the Government of India and signed by deaf signers.</p>
        <p class="muted small mt8">Hands are found with MediaPipe Hand Landmarker (Google, Apache 2.0).</p>
        <p class="muted small mt12">Your progress is saved on this device only. There is no account.</p></section>
      <section class="card" data-reset-box><div class="label">Your progress</div>
        <div data-reset-ask hidden><p class="mt8"><b>Reset all your progress?</b></p>
          <p class="muted small mt8">Your streak, learned signs, camera results and minutes on this device will be erased. This cannot be undone.</p>
          <div class="row mt12" style="flex-wrap:wrap"><button class="btn pri sm" data-reset-yes>Yes, reset</button><button class="btn quiet sm" data-reset-no>Keep my progress</button></div></div>
        <div data-reset-idle><p class="muted small mt8">Start again from the first lesson.</p>
          <button class="btn quiet sm mt12" data-reset>Reset my progress</button></div></section></aside></div>`;
  return shell(ctx, { tab: 'you', title: 'You', body, right: streakPill(streak) });
}

export function mount(root, ctx) {
  const ask = root.querySelector('[data-reset-ask]');
  const idle = root.querySelector('[data-reset-idle]');
  const show = (asking) => { ask.hidden = !asking; idle.hidden = asking; };
  const onClick = (e) => {
    if (e.target.closest('[data-reset]')) { show(true); ask.querySelector('[data-reset-no]').focus(); }
    else if (e.target.closest('[data-reset-no]')) { show(false); idle.querySelector('[data-reset]').focus(); }
    else if (e.target.closest('[data-reset-yes]')) {
      ctx.progress.reset();
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    }
  };
  root.addEventListener('click', onClick);
  return () => root.removeEventListener('click', onClick);
}
