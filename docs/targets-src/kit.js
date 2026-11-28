// Sanket drawing kit: icons, the signer picture, the camera view with hand points, the page frame.
// Pictures of people are placeholder drawings. The built app shows real ISL clips.
const P = {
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
};
const ic = (n, s) => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"${s ? ` style="${s}"` : ''}>${P[n]}</svg>`;

// ---- the signer (placeholder drawing of a person signing) ----
const POSE = {
  // palms pressed together at the chest
  namaste: `<path d="M96 300 L150 246" stroke="var(--skin2)" stroke-width="24" stroke-linecap="round"/><path d="M224 300 L170 246" stroke="var(--skin2)" stroke-width="24" stroke-linecap="round"/>
    <path d="M160 188 C148 204 144 228 146 256 L174 256 C176 228 172 204 160 188Z" fill="var(--skin)"/><path d="M160 192 L160 256" stroke="var(--skin2)" stroke-width="2"/>`,
  // flat hand at the chin, moving forward
  chin: `<path d="M232 300 L190 214" stroke="var(--skin2)" stroke-width="24" stroke-linecap="round"/>
    <rect x="168" y="168" width="24" height="50" rx="12" transform="rotate(-24 180 193)" fill="var(--skin)"/>
    <path d="M200 176 C224 170 244 176 258 190" fill="none" stroke="var(--teal)" stroke-width="4" stroke-dasharray="2 9" stroke-linecap="round"/><path d="M250 178 l10 13 -15 3" fill="none" stroke="var(--teal)" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>`,
  // open hand raised
  wave: `<path d="M228 300 L246 214" stroke="var(--skin2)" stroke-width="24" stroke-linecap="round"/>
    <rect x="228" y="158" width="40" height="46" rx="16" fill="var(--skin)"/>
    <g stroke="var(--skin)" stroke-width="9" stroke-linecap="round"><path d="M234 162v-22"/><path d="M244 160v-28"/><path d="M254 160v-26"/><path d="M263 164v-20"/><path d="M228 186l-12-10"/></g>`,
  // one hand flat, the other pointing at it (two-handed letter)
  two: `<path d="M100 300 L134 246" stroke="var(--skin2)" stroke-width="24" stroke-linecap="round"/><path d="M222 300 L196 250" stroke="var(--skin2)" stroke-width="24" stroke-linecap="round"/>
    <rect x="112" y="204" width="42" height="48" rx="16" fill="var(--skin)"/>
    <g stroke="var(--skin)" stroke-width="9" stroke-linecap="round"><path d="M118 208v-20"/><path d="M128 206v-26"/><path d="M138 206v-24"/><path d="M148 210v-18"/><path d="M154 232l12-8"/></g>
    <rect x="178" y="226" width="34" height="34" rx="14" fill="var(--skin)"/><path d="M182 236 L158 214" stroke="var(--skin)" stroke-width="9" stroke-linecap="round"/>`,
  // fist on the chest, small circle
  chest: `<path d="M226 300 L196 250" stroke="var(--skin2)" stroke-width="24" stroke-linecap="round"/>
    <rect x="158" y="222" width="42" height="38" rx="16" fill="var(--skin)"/>
    <circle cx="178" cy="240" r="34" fill="none" stroke="var(--teal)" stroke-width="4" stroke-dasharray="2 9" stroke-linecap="round"/>`,
};
const BG = { teal: 'var(--teal-soft)', gold: 'var(--gold-soft)', sand: 'var(--sunk)', rose: '#F6E3DC' };
function signer(pose = 'namaste', bg = 'teal') {
  return `<svg class="fig" viewBox="0 0 320 300" preserveAspectRatio="xMidYMax slice" role="img" aria-label="Placeholder drawing of a person signing">
    <rect width="320" height="300" fill="${BG[bg]}"/>
    <path d="M62 300 C62 236 104 208 160 208 C216 208 258 236 258 300Z" fill="var(--shirt)"/>
    <rect x="145" y="168" width="30" height="48" rx="12" fill="var(--skin2)"/>
    <ellipse cx="160" cy="128" rx="44" ry="52" fill="var(--skin)"/>
    <path d="M114 122 C110 74 140 62 162 64 C192 62 212 82 206 126 C200 100 186 92 160 94 C138 92 124 102 114 122Z" fill="var(--hair)"/>
    <circle cx="144" cy="130" r="4" fill="var(--hair)"/><circle cx="176" cy="130" r="4" fill="var(--hair)"/>
    <path d="M146 152 Q160 164 174 152" fill="none" stroke="var(--hair)" stroke-width="3.5" stroke-linecap="round"/>
    ${POSE[pose]}</svg>`;
}

// ---- hand points (the 21 points the camera finds on each hand) ----
const HP = [[50,112],[34,100],[22,86],[14,72],[8,60],[38,66],[35,44],[33,30],[32,18],[50,62],[50,38],[50,22],[50,8],[61,65],[64,43],[66,29],[67,18],[71,72],[77,56],[80,45],[82,36]];
const HL = [[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[5,9],[9,10],[10,11],[11,12],[9,13],[13,14],[14,15],[15,16],[13,17],[17,18],[18,19],[19,20],[0,17]];
function hand(x, y, s, rot, mirror, col, off = []) {
  const lines = HL.map(([a, b]) => `<line x1="${HP[a][0]}" y1="${HP[a][1]}" x2="${HP[b][0]}" y2="${HP[b][1]}"/>`).join('');
  const dots = HP.map((p, i) => `<circle cx="${p[0]}" cy="${p[1]}" r="3.4" fill="${off.includes(i) ? '#F2A61D' : '#fff'}"/>`).join('');
  return `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${mirror ? -s : s} ${s}) translate(-50 -60)"><g stroke="${col}" stroke-width="3.2" stroke-linecap="round">${lines}</g>${dots}</g>`;
}
// state: 'ok' (green, palms together), 'near' (amber, palms apart), 'live' (teal), 'none'
function scene(state = 'live', mode = 'one') {
  const col = { ok: '#35D07F', near: '#F2A61D', live: '#5FD3DE' }[state] || '#5FD3DE';
  const off = state === 'near' ? [7, 8, 11, 12, 15, 16] : [];
  const hands = state === 'none' ? '' : mode === 'two'
    ? hand(158, 214, 0.86, 14, false, col, off) + hand(246, 214, 0.86, -14, true, col, off)
    : hand(292, 150, 1.02, state === 'near' ? 26 : 6, true, col, off);
  return `<svg class="scene" viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Camera view with hand points">
    <path d="M70 300 C70 232 124 204 200 204 C276 204 330 232 330 300Z" fill="#4b565d"/>
    <rect x="182" y="150" width="36" height="62" rx="14" fill="#566169"/>
    <ellipse cx="200" cy="110" rx="50" ry="60" fill="#5d6971"/>
    ${hands}
    <g fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="3" stroke-linecap="round"><path d="M28 54V34a8 8 0 0 1 8-8h20"/><path d="M372 54V34a8 8 0 0 0-8-8h-20"/><path d="M28 246v20a8 8 0 0 0 8 8h20"/><path d="M372 246v20a8 8 0 0 1-8 8h-20"/></g></svg>`;
}

// ---- page frame ----
const KNOWS = 12, TOTAL = 30; // plan: 30 signs to watch (20 words, numbers 1 to 10); the camera checks 12 at first
const TABS = [['learn', 'Learn', 'book', 'home'], ['interpret', 'Interpret', 'talk', 'interpret'], ['dictionary', 'Dictionary', 'search', 'dictionary'], ['you', 'You', 'user', 'you']];
function shell(active, title, body, opts = {}) {
  const nav = TABS.map(([id, name, icon]) => `<button class="nav${id === active ? ' on' : ''}"${id === active ? ' aria-current="page"' : ''}>${ic(icon)}${name}</button>`).join('');
  const tabs = TABS.map(([id, name, icon]) => `<button class="tab${id === active ? ' on' : ''}"${id === active ? ' aria-current="page"' : ''}>${ic(icon)}${name}</button>`).join('');
  return `<div class="app"><aside class="side"><div class="logo"><div class="mark">${ic('hand')}</div><div><b>Sanket</b><span class="hi">संकेत</span></div></div>
    <nav aria-label="Main">${nav}</nav><div class="grow"></div>
    <div class="knows"><b>The camera checks ${KNOWS} of ${TOTAL} signs</b>Hands only, not the face yet. It says so when it is not sure.<br><button>How it works ${ic('right', 'width:14px;height:14px;vertical-align:-2px')}</button></div></aside>
    <main class="main"><div class="wrap${opts.narrow ? ' narrow' : ''}"><header class="top">${opts.back ? `<button class="back" aria-label="Back">${ic('left')}</button>` : ''}<h1 class="page-title">${title}</h1>${opts.right || ''}</header>${body}</div></main>
    <nav class="tabbar" aria-label="Main">${tabs}</nav></div>`;
}
function focus(pct, body, foot, footClass = '') {
  return `<div class="focus"><div class="ftop"><button class="iconbtn" aria-label="Close lesson">${ic('x')}</button><div class="bar" role="progressbar" aria-label="Lesson progress" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"><i style="width:${pct}%"></i></div><span class="pill streak">${ic('flame')}4</span></div>
    <div class="fbody">${body}</div><div class="ffoot ${footClass}"><div class="in">${foot}</div></div></div>`;
}
