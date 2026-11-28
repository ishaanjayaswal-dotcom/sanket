// Sanket kit: every shared part a screen uses. Ported from docs/targets-src/kit.js (the approved pictures).
// Screens build HTML strings from these helpers and never invent a colour, size or control of their own.
// See js/screens/README.md for the list and how a screen module is shaped.

export const P = {
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  right: '<path d="m9 18 6-6-6-6"/>',
  left: '<path d="m15 18-6-6 6-6"/>',
  search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  play: '<polygon points="6 3 20 12 6 21 6 3"/>',
  user: '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  mic: '<path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><path d="M12 19v3"/>',
  volume: '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/>',
  camera: '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/>',
  replay: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',
  flip: '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>',
  flame: '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>',
  book: '<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>',
  lock: '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  star: '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>',
  arrow: '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
  keyboard: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="M6 8h.01M10 8h.01M14 8h.01M18 8h.01M8 12h.01M12 12h.01M16 12h.01M7 16h10"/>',
  alert: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
  talk: '<path d="M14 9a2 2 0 0 1-2 2H6l-4 4V4c0-1.1.9-2 2-2h8a2 2 0 0 1 2 2z"/><path d="M18 9h2a2 2 0 0 1 2 2v11l-4-4h-6a2 2 0 0 1-2-2v-1"/>',
  hand: '<path d="M18 11V6a2 2 0 0 0-4 0"/><path d="M14 10V4a2 2 0 0 0-4 0v2"/><path d="M10 10.5V6a2 2 0 0 0-4 0v8"/><path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15"/>',
  info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
  move: '<path d="M5 9l-3 3 3 3"/><path d="M19 9l3 3-3 3"/><path d="M2 12h20"/>',
  pin: '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
  smile: '<circle cx="12" cy="12" r="10"/><path d="M8 14s1.5 2 4 2 4-2 4-2"/><path d="M9 9h.01M15 9h.01"/>',
  shield: '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/>',
  plus: '<path d="M5 12h14M12 5v14"/>',
  copy: '<rect width="14" height="14" x="8" y="8" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
  slow: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
  tool: '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>',
};

/** An icon from the set above. `style` is only for the inline sizes the pictures use (14 or 16 px). */
export const ic = (name, style) =>
  `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"${style ? ` style="${style}"` : ''}>${P[name] || ''}</svg>`;

/** Escape text for HTML. Use on every value that is not a fixed string. */
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

/** Join a list of words in plain English: "A, B and C". */
export const andList = (words) => (words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`);

/** Plural helper: plural(2, 'sign') -> "2 signs". */
export const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

// ---------- page frame ----------

/** The four main tabs: [id, label, icon, href]. The sidebar on a laptop and the round tab bar on a phone. */
export const TABS = [
  ['learn', 'Learn', 'book', '#/'],
  ['interpret', 'Interpret', 'talk', '#/interpret'],
  ['dictionary', 'Dictionary', 'search', '#/dictionary'],
  ['you', 'You', 'user', '#/you'],
];

/**
 * The main page frame: sidebar (laptop), round tab bar (phone), page title row.
 * ctx: the router context (counts come from ctx.data, never typed).
 * o: { tab, title, body, right?, back? (href or true for history back), narrow? }
 */
export function shell(ctx, o) {
  const { cameraCount, total } = ctx.data;
  const link = (cls) => ([id, name, icon, href]) =>
    `<a class="${cls}${id === o.tab ? ' on' : ''}" href="${href}"${id === o.tab ? ' aria-current="page"' : ''}>${ic(icon)}${name}</a>`;
  const back = o.back ? `<a class="back" href="${o.back === true ? '#/' : esc(o.back)}" aria-label="Back" data-back>${ic('left')}</a>` : '';
  return `<div class="app"><aside class="side"><a class="logo" href="#/" aria-label="Sanket, home"><div class="mark">${ic('hand')}</div><div><b>Sanket</b><span class="hi">संकेत</span></div></a>
    <nav aria-label="Main">${TABS.map(link('nav')).join('')}</nav><div class="grow"></div>
    <div class="knows">${cameraCount
    ? `<b>The camera checks ${cameraCount} of ${total} signs</b>Hands only, not the face yet. It says so when it is not sure.`
    : '<b>The camera check is coming</b>For now every sign is watch only: watch the clip and copy it.'}<br><a href="#/limits">How it works ${ic('right', 'width:14px;height:14px')}</a></div></aside>
    <main class="main" id="main"><div class="wrap${o.narrow ? ' narrow' : ''}"><header class="top">${back}<h1 class="page-title" tabindex="-1">${o.title}</h1>${o.right || ''}</header>${o.body}</div></main>
    <nav class="tabbar" aria-label="Main">${TABS.map(link('tab')).join('')}</nav></div>`;
}

/**
 * The lesson (focus) frame: close button, progress bar, streak, body, sticky footer.
 * o: { pct, body, foot, footClass? ('good' | 'bad' | ''), close? (href, default '#/'), streak (number) }
 */
export function focus(o) {
  return `<div class="focus"><div class="ftop"><a class="iconbtn" href="${esc(o.close || '#/')}" aria-label="Close lesson">${ic('x')}</a>
    <div class="bar" role="progressbar" aria-label="Lesson progress" aria-valuenow="${Math.round(o.pct)}" aria-valuemin="0" aria-valuemax="100"><i style="width:${o.pct}%"></i></div>${streakPill(o.streak ?? 0)}</div>
    <div class="fbody" id="main">${o.body}</div><div class="ffoot ${o.footClass || ''}"><div class="in">${o.foot}</div></div></div>`;
}

/** Streak pill (gold, flame). */
export const streakPill = (n) => `<span class="pill streak" aria-label="${plural(n, 'day')} streak">${ic('flame')}${n}</span>`;

// ---------- clips ----------

/**
 * The sign clip player: real ISLRTC clip, loops muted, Slow (0.5x) toggle and Play again.
 * o: { cap? (caption tag), extra? (more .vbtn buttons), autoplay? (default true),
 *      hideLabel? (cover the word ISLRTC burns into the clip; use it wherever the learner must guess the sign) }
 * Behaviour is wired by wire(root), which the router calls after every render.
 */
export function player(sign, o = {}) {
  const cap = o.cap ?? 'Clip: ISLRTC dictionary';
  const [lx, ly, lw, lh, lbg] = sign.label || [];
  const mask = o.hideLabel && sign.label
    ? `<span class="vmask" data-label="${[lx, ly, lw, lh].join(',')}"${/^#[0-9a-f]{6}$/i.test(lbg || '') ? ` style="background:${lbg}"` : ''} aria-hidden="true"></span>` : '';
  return `<div class="video" data-player>
    <video src="${esc(sign.clip)}" poster="${esc(sign.poster)}" muted playsinline loop preload="auto"${o.autoplay === false ? '' : ' autoplay'} aria-label="${o.hideLabel ? 'ISL clip of the sign to guess' : `ISL clip of the sign ${esc(sign.word)}`}"></video>
    ${mask}<span class="vcap tag">${esc(cap)}</span>
    <div class="vstate" hidden><div><b>This clip did not load</b>Check your connection, then try again.<div class="mt12"><button class="btn quiet sm" data-retry>Try again</button></div></div></div>
    <div class="vctl"><button class="vbtn round" data-replay aria-label="Play again">${ic('replay')}</button><button class="vbtn" data-slow aria-pressed="false">${ic('slow')}Slow</button>${o.extra || ''}</div></div>`;
}

/** Small square picture of a sign (poster frame of its clip). */
export const thumb = (sign) => `<span class="thumb"><img src="${esc(sign.poster)}" alt="" loading="lazy"></span>`;

/** Tag that says whether the camera checks this sign. */
export const checkTag = (sign) => (sign.check === 'camera'
  ? `<span class="tag teal">${ic('camera')}Camera check</span>`
  : '<span class="tag">Watch only</span>');

/** Dictionary card for one sign (links to its sign page). */
export const signcard = (sign) => `<a class="signcard" href="#/sign/${esc(sign.id)}"><div class="video"><img src="${esc(sign.poster)}" alt="" loading="lazy"></div>
  <div class="b"><span class="t"><b>${esc(sign.word)}</b><span class="hi muted">${esc(sign.hindi)}</span></span>${checkTag(sign)}</div></a>`;

/** One row of a list: thumb, word, Hindi, optional tag, chevron. */
export const signRow = (sign, href, tagHtml = '') => `<a class="item" href="${esc(href)}">${thumb(sign)}<span class="t"><b>${esc(sign.word)}</b><span class="hi">${esc(sign.hindi)}</span></span>${tagHtml}${ic('right')}</a>`;

// ---------- sign notes and results ----------

export const note = (icon, k, v) => `<div class="note"><span class="k">${ic(icon)}</span><div><b>${esc(k)}</b><span>${esc(v)}</span></div></div>`;

/** The four hand notes of a sign; a note that is null is left out. */
export const notes = (sign) => {
  const n = sign.notes || {};
  return [['hand', 'Hand shape', n.hand], ['pin', 'Where', n.where], ['move', 'Movement', n.movement], ['smile', 'Face', n.face]]
    .filter(([, , v]) => v).map(([i, k, v]) => note(i, k, v)).join('');
};

export const NOTES_SOURCE = 'Notes written from the ISLRTC clip. A deaf signer has not checked them yet.';

/** Band names, used everywhere a camera result is shown. */
export const BAND = { got: 'Got it', close: 'Close', again: 'Try again' };

/** Three-band meter: band is 'again' | 'close' | 'got'. */
export function bands(band) {
  const n = { again: 1, close: 2, got: 3 }[band] || 0;
  return `<div class="bands b${n}" role="img" aria-label="Result: ${BAND[band] || 'none yet'}"><i></i><i></i><i></i></div>
  <div class="bandl"><span${n === 1 ? ' class="on"' : ''}>Try again</span><span${n === 2 ? ' class="on"' : ''}>Close</span><span${n === 3 ? ' class="on"' : ''}>Got it</span></div>`;
}

/** Tag for a stored result band. */
export const bandTag = (band) => `<span class="tag${band === 'got' ? ' good' : band === 'close' ? ' gold' : ''}">${BAND[band] || ''}</span>`;

/** A check line: ok true = green tick, false = gold arrow; hint shows on the right. */
export const check = (ok, text, hint = '') =>
  `<div class="check"><span class="st${ok ? '' : ' todo'}">${ic(ok ? 'check' : 'arrow')}</span>${esc(text)}${hint ? `<small>${esc(hint)}</small>` : ''}</div>`;

/** Week dots, Monday first. days: [{label, on}] x 7 (progress.week() returns this). */
export const week = (days) => `<div class="week">${days.map((d) =>
  `<div><span class="d">${d.label}</span><span class="c${d.on ? ' on' : ''}">${d.on ? ic('check') : ''}</span></div>`).join('')}</div>`;

// ---------- empty, loading, error ----------

/** Empty state. o: { icon?, title, text?, action? (HTML, e.g. a .btn link) } */
export const emptyState = (o) => `<div class="state">${o.icon ? `<span class="k">${ic(o.icon)}</span>` : ''}<h2>${esc(o.title)}</h2>${o.text ? `<p class="muted">${esc(o.text)}</p>` : ''}${o.action ? `<div class="mt8">${o.action}</div>` : ''}</div>`;

/** Loading state: grey blocks in the shape of the content. heights in px from the token scale. */
export const loadingState = (heights = [96, 220, 72]) =>
  `<div class="grid" aria-busy="true" aria-label="Loading">${heights.map((h) => `<div class="skel" style="height:${h}px"></div>`).join('')}</div>`;

/** Error state with a retry link (default: reload this page). */
export const errorState = (o = {}) => `<div class="state error" role="alert"><span class="k">${ic('alert')}</span><h2>${esc(o.title || 'Something went wrong')}</h2>
  <p class="muted">${esc(o.text || 'Sanket could not open this page.')}</p><div class="mt8"><a class="btn quiet sm" href="${esc(o.href || location.hash || '#/')}" data-reload>Try again</a></div></div>`;

/** A screen that a later lane fills. Plain and honest, never fake data. */
export const placeholder = (what, lane) => emptyState({
  icon: 'tool', title: `${what} is being built`,
  text: `This part of Sanket arrives in the next build (${lane}).`,
  action: '<a class="btn quiet sm" href="#/">Back to Learn</a>',
});

// ---------- behaviour ----------

/** Wire shared behaviour inside root: clip players. The router calls this after every render. */
export function wire(root) {
  root.querySelectorAll('[data-player]').forEach((box) => {
    const v = box.querySelector('video');
    const state = box.querySelector('.vstate');
    const slow = box.querySelector('[data-slow]');
    const play = () => { const p = v.play(); if (p) p.catch(() => {}); };
    v.addEventListener('error', () => { state.hidden = false; });
    v.addEventListener('loadeddata', () => { state.hidden = true; });
    box.querySelector('[data-replay]').addEventListener('click', () => { v.currentTime = 0; play(); });
    slow.addEventListener('click', () => {
      const on = slow.getAttribute('aria-pressed') !== 'true';
      slow.setAttribute('aria-pressed', String(on));
      v.playbackRate = on ? 0.5 : 1;
      v.defaultPlaybackRate = v.playbackRate;
      play();
    });
    box.querySelector('[data-retry]').addEventListener('click', () => { state.hidden = true; v.load(); play(); });
    const mask = box.querySelector('.vmask');
    if (mask) {
      // Map the label box (fractions of the clip frame) through object-fit: cover and the 1.15 zoom
      // (transform-origin 50% 40%, see .video video in css/base.css) to pixels in this box.
      const [x, y, w, h] = mask.dataset.label.split(',').map(Number);
      const place = () => {
        const W = box.clientWidth; const H = box.clientHeight;
        const vw = v.videoWidth || 854; const vh = v.videoHeight || 480;
        const s = Math.max(W / vw, H / vh); const z = 1.15;
        const px = (fx) => W * 0.5 + ((W - vw * s) / 2 + fx * vw * s - W * 0.5) * z;
        const py = (fy) => H * 0.4 + ((H - vh * s) / 2 + fy * vh * s - H * 0.4) * z;
        Object.assign(mask.style, { left: `${px(x)}px`, top: `${py(y)}px`, width: `${w * vw * s * z}px`, height: `${h * vh * s * z}px` });
      };
      // The browser decodes the clip's grey a little differently from ffmpeg, so take the colour from the
      // decoded frame: a strip just above the label. The colour in clips/labels.json is only the first guess.
      const tint = () => {
        try {
          const c = document.createElement('canvas');
          c.width = v.videoWidth; c.height = v.videoHeight;
          const g = c.getContext('2d', { willReadFrequently: true });
          g.drawImage(v, 0, 0);
          const d = g.getImageData(Math.round(x * c.width), Math.max(0, Math.round(y * c.height) - 4), Math.max(1, Math.round(w * c.width)), 2).data;
          let r = 0; let gg = 0; let b = 0; const n = d.length / 4;
          for (let i = 0; i < d.length; i += 4) { r += d[i]; gg += d[i + 1]; b += d[i + 2]; }
          mask.style.background = `rgb(${Math.round(r / n)},${Math.round(gg / n)},${Math.round(b / n)})`;
        } catch { /* keep the stored colour */ }
      };
      place();
      v.addEventListener('loadedmetadata', place);
      v.addEventListener('loadeddata', tint, { once: true });
      if (v.readyState >= 2) tint();
      if (typeof ResizeObserver === 'function') new ResizeObserver(place).observe(box);
    }
    if (v.autoplay) play();
  });
}
