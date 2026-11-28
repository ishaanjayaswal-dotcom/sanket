// Sanket target screens. One function per screen; app.html picks one with ?v=<id>.
// Sign notes on these pictures are example wording. Real notes are written from the ISLRTC clip.
const video = (pose, bg, extra = '', cap = 'Clip: ISLRTC dictionary') => `<div class="video">${signer(pose, bg)}
  <span class="vcap tag">${cap}</span>
  <div class="vctl"><button class="vbtn round" aria-label="Play again">${ic('replay')}</button><button class="vbtn" aria-pressed="false">${ic('slow')}Slow</button>${extra}</div></div>`;
const thumb = (pose, bg) => `<span class="thumb">${signer(pose, bg)}</span>`;
const bands = (n) => `<div class="bands b${n}" role="img" aria-label="Result: ${['', 'Try again', 'Close', 'Got it'][n]}"><i></i><i></i><i></i></div>
  <div class="bandl"><span${n === 1 ? ' class="on"' : ''}>Try again</span><span${n === 2 ? ' class="on"' : ''}>Close</span><span${n === 3 ? ' class="on"' : ''}>Got it</span></div>`;
const check = (ok, text, hint = '') => `<div class="check"><span class="st${ok ? '' : ' todo'}">${ic(ok ? 'check' : 'arrow')}</span>${text}${hint ? `<small>${hint}</small>` : ''}</div>`;
const note = (icon, k, v) => `<div class="note"><span class="k">${ic(icon)}</span><div><b>${k}</b><span>${v}</span></div></div>`;
const notes = () => note('hand', 'Main hand', 'Flat hand, fingers together') + note('pin', 'Where', 'Starts with your fingertips at your chin') + note('move', 'Movement', 'Moves forward, away from you') + note('smile', 'Face', 'A small smile and a nod');
const seg = (on) => `<div class="seg" role="tablist" aria-label="Direction"><button role="tab" aria-selected="${on === 0}" class="${on === 0 ? 'on' : ''}">${ic('mic')}You speak, it signs</button><button role="tab" aria-selected="${on === 1}" class="${on === 1 ? 'on' : ''}">${ic('hand')}They sign, it reads</button></div>`;
const streak = `<span class="pill streak" aria-label="4 day streak">${ic('flame')}4</span>`;
const camTop = (label) => `<div class="ctop"><span class="cpill"><span class="dot"></span>${label}</span><span class="cpill">${ic('shield', 'width:14px;height:14px')}Video stays on this device</span></div>`;
const practiceList = () => `<div class="list">
  <button class="item">${thumb('chin', 'teal')}<span class="t"><b>Thank you</b><span class="hi">धन्यवाद</span></span><span class="tag gold">Close</span>${ic('right')}</button>
  <button class="item">${thumb('wave', 'gold')}<span class="t"><b>Yes</b><span class="hi">हाँ</span></span><span class="tag gold">Close</span>${ic('right')}</button>
  <button class="item">${thumb('chest', 'rose')}<span class="t"><b>Sorry</b><span class="hi">माफ़ कीजिए</span></span><span class="tag">Try again</span>${ic('right')}</button></div>`;

const S = {};

S.home = () => shell('learn', 'Learn', `<div class="homecols"><div>
  <section class="card hero">${thumb('chest', 'rose')}<div style="flex:1"><div class="label">Continue · Unit 1</div><h2>Sorry and Please</h2><p class="muted small">2 new signs · about 4 minutes</p></div><button class="btn pri only-desk">Continue${ic('arrow')}</button></section>
  <button class="btn pri block only-phone mt12">Continue${ic('arrow')}</button>
  <div class="path mt24"><div class="unit"><div style="flex:1"><h2>Unit 1 · First words</h2><p>5 lessons · 10 signs · 2 lessons done</p><div class="bar"><i style="width:40%"></i></div></div></div>
    <div class="nodes">
      <div class="node"><span class="dot">${ic('check')}</span><div><b>Hello and Thank you</b><small>Done · camera check passed</small></div></div>
      <div class="node"><span class="dot">${ic('check')}</span><div><b>Yes and No</b><small>Done · 1 sign to practise again</small></div></div>
      <div class="node now"><span class="dot">${ic('play')}</span><div><b>Sorry and Please</b><small>Up next · 4 minutes</small></div></div>
      <div class="node lock"><span class="dot">${ic('lock')}</span><div><b>Good and Bad</b><small>2 signs</small></div></div>
      <div class="node lock"><span class="dot">${ic('lock')}</span><div><b>Say it in a sentence</b><small>"Thank you, teacher"</small></div></div>
    </div>
    <div class="unit locked"><div style="flex:1"><h2>Unit 2 · At school</h2><p>Teacher, School, Friend, Help, Water, Food</p></div>${ic('lock')}</div>
  </div></div>
  <aside class="grid">
    <section class="card"><div class="row"><div class="ring"><b>6</b></div><div><div class="label">Today</div><h3 style="font-size:20px">6 of 10 minutes</h3><p class="muted small">4 more minutes keeps your streak.</p></div></div></section>
    <section class="card"><div class="label">Practise again</div>${practiceList()}</section>
    <section class="card"><div class="label">Who signs the clips</div><p class="mt8">Every clip is from the ISLRTC dictionary and is signed by a deaf signer.</p><p class="muted small mt8">Sanket is free. No sign-up, no adverts.</p></section>
  </aside></div>`, { right: streak });

S.watch = () => focus(20, `<div class="two"><div>${video('chin', 'teal', '<button class="vbtn">2 ways to sign</button>')}</div>
  <div><div class="label">New sign · 1 of 2</div><h1 class="word">Thank you</h1><div class="hi">धन्यवाद</div><div class="mt16">${notes()}</div></div></div>`,
  `<button class="btn ghost">I can't use my camera now</button><button class="btn pri">Try it on camera${ic('arrow')}</button>`);

const practice = (state) => {
  const ok = state === 'ok', none = state === 'none';
  const cam = `<div class="cam tall">${scene(state, 'one')}${camTop(none ? 'No hands yet' : 'Camera on')}<div class="pip">${signer('chin', 'teal')}</div></div>`;
  const right = none
    ? `<div class="label">Your turn</div><h1 class="word sm">Thank you</h1>
       <div class="tip plain mt16"><h3>I can't see your hands</h3><p>This is not a wrong answer. Let's fix the picture first.</p></div>
       <div class="steps3"><div>Move back until your shoulders are in the frame</div><div>Face a window or turn on a light</div><div>Hold your hands in front of your chest</div></div>`
    : `<div class="label">Your turn</div><h1 class="word sm">Thank you</h1><div class="mt16">${bands(ok ? 3 : 2)}</div>
       <div class="tip ${ok ? 'good' : ''} mt16"><h3>${ok ? 'Got it. That is Thank you.' : 'Close.'}</h3><p>${ok ? 'Hand shape, place and movement all matched.' : 'Start with your fingertips at your chin, then move your hand forward.'}</p></div>
       <div class="mt12">${check(true, 'Hand in view')}${check(true, 'Hand shape: flat, fingers together')}${check(ok, 'Starts at the chin', ok ? '' : 'a little higher')}</div>
       <p class="muted small mt8">The camera checks your hands only. Your face is part of the sign too, and it is not checked yet.</p>`;
  const foot = ok ? `<b style="color:var(--good-ink);font-family:var(--head);font-size:18px">2 of 2 signs done</b><button class="btn good">Continue${ic('arrow')}</button>`
    : none ? `<button class="btn ghost">Learn without the camera</button><button class="btn pri">Try again</button>`
    : `<button class="btn ghost">Skip for now</button><button class="btn quiet">${ic('replay')}Watch the sign again</button>`;
  return focus(ok ? 60 : 45, `<div class="two"><div>${cam}</div><div>${right}</div></div>`, foot, ok ? 'good' : '');
};
S.practice = () => practice('near');
S['practice-ok'] = () => practice('ok');
S['practice-nohands'] = () => practice('none');

S.quiz = () => focus(75, `<div class="two"><div>${video('chest', 'rose')}</div>
  <div><div class="label">Quick check</div><h1 class="word sm">Which sign is this?</h1>
  <div class="answers mt20"><button class="ans right" aria-pressed="true">Sorry<span class="hi">माफ़ कीजिए</span></button><button class="ans">Please<span class="hi">कृपया</span></button><button class="ans">Thank you<span class="hi">धन्यवाद</span></button><button class="ans">Hello<span class="hi">नमस्ते</span></button></div></div></div>`,
  `<b style="color:var(--good-ink);font-family:var(--head);font-size:18px">${ic('check', 'vertical-align:-4px;margin-right:6px')}Correct. That is Sorry.</b><button class="btn good">Continue${ic('arrow')}</button>`, 'good');

S.complete = () => focus(100, `<div class="center" style="max-width:560px;margin:8px auto 0">
  <div class="done-badge"><i>${ic('check')}</i></div><h1 class="word">Lesson done</h1><p class="muted" style="font-size:17px">You can now sign Sorry and Please.</p>
  <div class="stats mt24"><div class="stat"><span class="num">2</span><span>new signs</span></div><div class="stat"><span class="num">3 of 4</span><span>camera checks passed</span></div><div class="stat"><span class="num">4 min</span><span>today: 10 of 10</span></div></div>
  <div class="card mt16"><div class="week">${['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => `<div><span class="d">${d}</span><span class="c${i > 1 && i < 6 ? ' on' : ''}">${i > 1 && i < 6 ? ic('check') : ''}</span></div>`).join('')}</div><p class="mt12" style="font-family:var(--head);font-weight:600;font-size:18px">5 day streak</p></div>
  <div class="label mt24">Signs you know now</div><div class="gloss mt8" style="justify-content:center">${['Hello', 'Thank you', 'Yes', 'No', 'Sorry', 'Please'].map((w) => `<span class="gl">${w}</span>`).join('')}</div></div>`,
  `<button class="btn quiet">Practise these again</button><button class="btn pri">Next: Good and Bad${ic('arrow')}</button>`);

const CAN = ['Hello', 'Thank you', 'Sorry', 'Please', 'Yes', 'No', 'Water', 'Food', 'Help', 'Teacher', 'Good', 'Bad'];
const reads = (unsure) => shell('interpret', 'Interpret', `${seg(1)}
  <div class="icols mt20"><div><div class="cam">${scene('live', 'one')}${camTop('Reading signs')}</div>
    <div class="ctl mt16"><button class="sidebtn"><span class="c">${ic('flip')}</span>Flip</button><button class="big" aria-label="Stop reading"><i></i></button><button class="sidebtn"><span class="c">${ic('keyboard')}</span>Type</button></div></div>
  <div class="grid"><section class="card"><div class="label">They signed</div>
    <p class="caption mt8">Teacher · ${unsure ? '<span class="q">?</span>' : '<span class="now">water</span>'}</p>
    ${unsure ? `<p class="mt16" style="font-weight:600">I'm not sure about the last sign. Was it:</p><div class="chips mt12"><button class="chip">Water</button><button class="chip">Help</button><button class="chip">Neither, sign it again</button></div>`
      : `<div class="conf"><span>Teacher: <b>sure</b></span><span>Water: <b>sure</b></span></div><div class="row mt16"><button class="btn pri sm">${ic('volume')}Speak it</button><button class="btn quiet sm">Clear</button></div>`}</section>
    <section class="card"><div class="label">It can read ${KNOWS} signs so far</div><div class="chips mt12">${CAN.map((w) => `<span class="tag">${w}</span>`).join('')}</div>
    <p class="muted small mt12">${ic('info', 'width:16px;height:16px;vertical-align:-3px;margin-right:4px')}A helper, not an interpreter. For anything important, ask a human interpreter.</p></section></div></div>`);
S.interpret = () => reads(false);
S['interpret-unsure'] = () => reads(true);

S.speak = () => shell('interpret', 'Interpret', `${seg(0)}
  <div class="icols mt20"><div><div class="video">${signer('two', 'teal')}<span class="vcap tag">Sign 3 of 4 · BOOK</span>
    <div class="vctl"><button class="vbtn round" aria-label="Previous sign">${ic('left')}</button><button class="vbtn round" aria-label="Play again">${ic('replay')}</button><button class="vbtn">${ic('slow')}Slow</button><button class="vbtn round" aria-label="Next sign" style="margin-left:auto">${ic('right')}</button></div></div></div>
  <div class="grid"><section class="card"><div class="label">You said</div><p class="typed mt8">Aarav, where is your book?</p>
    <div class="field mt16"><input aria-label="Type a sentence" placeholder="Type, or tap the mic"><button class="iconbtn" aria-label="Speak" style="background:var(--teal);color:#fff;border:0">${ic('mic')}</button></div></section>
    <section class="card"><div class="label">In ISL order</div><div class="gloss mt12"><span class="gl spell done">Aarav · as text</span><span class="gl done">YOUR</span><span class="gl on">BOOK</span><span class="gl">WHERE</span></div>
    <p class="muted small mt12">Question words go last in ISL. This is one simple rule, and a deaf signer has not checked it yet.</p>
    <p class="muted small mt8">No sign for "Aarav" yet, so the name is shown as written text.</p></section></div></div>`);

S.facetoface = () => `<div class="split"><section class="half far" aria-label="The other person's side">
    <div class="label">Aarav signed</div><p class="caption mt8">Teacher · <span class="now">water</span> · please</p>
    <div class="row mt16"><button class="btn pri sm">${ic('volume')}Speak it</button><button class="btn quiet sm">${ic('mic')}Reply by voice</button></div></section>
  <div class="mid"><button class="iconbtn" aria-label="Close face to face">${ic('x')}</button><span class="tag teal">Face to face</span><button class="iconbtn" aria-label="Flip the two sides">${ic('flip')}</button></div>
  <section class="half near" aria-label="The signer's side"><div class="nearcols"><div class="video">${signer('wave', 'gold')}<span class="vcap tag">Teacher said: YES</span></div>
    <div class="cam">${scene('live', 'one')}<div class="ctop"><span class="cpill"><span class="dot"></span>Reading signs</span></div></div></div>
    <p class="typed mt12">"Yes, go and drink water."</p></section></div>`;

const card = (name, hi, pose, bg, cam) => `<button class="signcard"><div class="video">${signer(pose, bg)}</div><div class="b"><span class="t"><b>${name}</b><span class="hi muted">${hi}</span></span><span class="tag ${cam ? 'teal' : ''}">${cam ? ic('camera') + 'Camera check' : 'Watch only'}</span></div></button>`;
const dictTop = (q) => `<div class="field">${ic('search')}<input aria-label="Search signs" placeholder="Search ${TOTAL} signs" value="${q}"></div>
  <div class="chips scroll mt16">${['All', 'Greetings', 'At school', 'Family', 'Questions', 'Numbers'].map((c, i) => `<button class="chip${i === 0 ? ' on' : ''}">${c}</button>`).join('')}</div>`;
S.dictionary = () => shell('dictionary', 'Dictionary', `${dictTop('')}
  <h2 class="group">Greetings</h2><div class="cards3">${card('Hello', 'नमस्ते', 'wave', 'gold', 1)}${card('Thank you', 'धन्यवाद', 'chin', 'teal', 1)}${card('Sorry', 'माफ़ कीजिए', 'chest', 'rose', 1)}</div>
  <h2 class="group">At school</h2><div class="cards3">${card('Teacher', 'शिक्षक', 'two', 'sand', 1)}${card('Friend', 'दोस्त', 'namaste', 'teal', 0)}${card('Help', 'मदद', 'two', 'gold', 1)}</div>`);
S['dictionary-empty'] = () => shell('dictionary', 'Dictionary', `${dictTop('photosynthesis')}
  <div class="emptybox mt24"><h2 style="font-size:24px">No sign for "photosynthesis" yet</h2><p class="muted mt8">Sanket has ${TOTAL} signs so far. The government ISLRTC dictionary has 10,000, signed by deaf signers.</p>
  <div class="row mt20" style="justify-content:center;flex-wrap:wrap"><button class="btn pri">Look it up in the ISLRTC dictionary${ic('arrow')}</button><button class="btn quiet">See all ${TOTAL} signs</button></div>
  <p class="muted small mt16">Sanket does not spell words letter by letter yet. It has no letter clips.</p></div>`);

S.sign = () => shell('dictionary', 'Thank you', `<div class="icols"><div>${video('chin', 'teal')}
    <div class="seg mt12" role="tablist" aria-label="Ways to sign"><button role="tab" aria-selected="true" class="on">Sign 1</button><button role="tab" aria-selected="false">Sign 2</button></div>
    <p class="muted small mt8">There are 2 ways to sign this in the dictionary. Your city may use the other one.</p></div>
  <div><div class="hi" style="font-size:26px">धन्यवाद</div>
    <div class="mt12"><div class="prop"><span>Category</span><span>Greetings</span></div><div class="prop"><span>Hands</span><span>One hand</span></div><div class="prop"><span>Camera check</span><span><span class="tag teal">${ic('camera')}Yes</span></span></div><div class="prop"><span>Signed by</span><span>A deaf signer, ISLRTC dictionary</span></div></div>
    <div class="mt12">${notes()}</div>
    <div class="row mt20" style="flex-wrap:wrap"><button class="btn pri">${ic('camera')}Practise on camera</button><button class="btn quiet">${ic('plus')}Add to practise list</button></div></div></div>`, { back: true });

S.you = () => shell('you', 'You', `<div class="homecols"><div class="grid">
  <div class="stats"><div class="stat"><span class="num">10 of ${TOTAL}</span><span>signs learned</span></div><div class="stat"><span class="num">7 of 12</span><span>camera checks passed</span></div><div class="stat"><span class="num">38 min</span><span>this week</span></div></div>
  <section class="card"><div class="label">This week</div><div class="week mt12">${['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => `<div><span class="d">${d}</span><span class="c${i > 1 && i < 6 ? ' on' : ''}">${i > 1 && i < 6 ? ic('check') : ''}</span></div>`).join('')}</div></section>
  <section class="card"><div class="label">Practise again</div>${practiceList()}</section></div>
  <aside class="grid"><section class="card"><div class="label">Settings</div>
    <div class="list"><button class="item"><span class="t"><b>Words shown in</b><span class="hi">English and हिन्दी</span></span>${ic('right')}</button><button class="item"><span class="t"><b>Signing hand</b><span class="hi">Right</span></span>${ic('right')}</button><button class="item"><span class="t"><b>Camera</b><span class="hi">Allowed</span></span>${ic('right')}</button></div></section>
  <section class="card"><div class="list"><button class="item"><span class="t"><b>How the camera check works</b><span class="hi">What it can and cannot do</span></span>${ic('right')}</button><button class="item"><span class="t"><b>Credits</b><span class="hi">ISLRTC dictionary, MediaPipe</span></span>${ic('right')}</button></div>
    <p class="muted small mt12">Your progress is saved on this device only. There is no account.</p></section></aside></div>`, { right: streak });

S.limits = () => shell('you', 'The camera check', `<div class="steps">
  <div class="step"><span class="n">1</span><b>Finds your hands</b><p>21 points on each hand, found inside your browser.</p></div>
  <div class="step"><span class="n">2</span><b>Tidies the points</b><p>A small hand far away and a big hand close up look the same.</p></div>
  <div class="step"><span class="n">3</span><b>Compares with examples</b><p>Recordings of each sign from 3 people.</p></div>
  <div class="step"><span class="n">4</span><b>Answers in 3 bands</b><p>Got it, Close with one tip, or Try again.</p></div></div>
  <div class="yn mt16"><section class="card"><div class="label">It can</div><ul><li>Check ${KNOWS} of the ${TOTAL} signs</li><li>Tell you which finger or hand is off</li><li>Say "I can't see your hands" instead of marking you wrong</li><li>Work with the video never leaving this device</li></ul></section>
  <section class="card"><div class="label">It cannot yet</div><ul><li>See your face or body, which are part of a sign</li><li>Follow two hands that touch or cross</li><li>Read sentences or signs it was not shown</li><li>Replace a human interpreter</li></ul></section></div>
  <section class="card mt16"><div class="label">Our tests</div><table class="t mt8"><thead><tr><th>Test</th><th class="r">Target</th><th class="r">Result</th></tr></thead><tbody>
    <tr><td>A person the app never saw, 60 tries</td><td class="r">48 of 60</td><td class="r"><span class="tag">Not run yet</span></td></tr>
    <tr><td>A person who recorded examples, 60 tries</td><td class="r">54 of 60</td><td class="r"><span class="tag">Not run yet</span></td></tr>
    <tr><td>The wrong sign on purpose, 24 tries</td><td class="r">at most 2 passed</td><td class="r"><span class="tag">Not run yet</span></td></tr>
    <tr><td>Dark room, hands out of view</td><td class="r">never "Try again"</td><td class="r"><span class="tag">Not run yet</span></td></tr></tbody></table></section>`, { back: true });
