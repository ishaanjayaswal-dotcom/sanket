FAIL (A4, C1)

# Sanket S7 re-audit, round 3 of 3

Reviewed only `6df9166fbd702f4afd5fa406d762e9e0bbd90e7c..cba83d368a900912727dcd2de519fb4e06be5601` and the four round-2 Musts. Auditor: GPT-6.2 Sol, Codex. F4's pinned commit credits Claude Opus 5.5. No app changes. The calibration command rewrote both outputs byte-for-byte as committed.

| ID | Verdict | Fresh command evidence |
| --- | --- | --- |
| A1 | CLOSED | Commands 1, 2 and 3, exit 0 each. The test suite passed the shipped reversed and held cases. The eval found limits for 8 of 8 and every row was under its lowest measured negative. The seven original reversed Water takes all read `again` at `.28801, .36591, .28351, .36591, .39015, .28351, .38906` against Got it `.170`. |
| A4 | OPEN | Commands 1 and 3, exit 0 each. The empty-frame, missing-limit, zero, inverted and uncalibrated cases no longer count, and the shipped data reads 8/30, 1 signer, 56 active examples. But when Water has 2 distinct people and Hello has 3, `js/app.js:68` returns 2 and `js/screens/limits.js:26` prints **“Recordings of each sign from 2 people.”** The number shown for Hello is false. The new tests at `tests/router.test.mjs:193` check 2/1 (which suppresses the number) and 3/3 but not two different counts both ≥2. Say “at least N people per sign” or omit the number for uneven coverage. |
| B1 | CLOSED | Commands 1 and 4, exit 0 each. Practice's 4:3, 16:9, portrait and cropped tests passed. The independent controller probe drew the actual 4:3 midpoint at (320,240) in Practice, front Interpret and rear Interpret. A cropped, off-centre point drew at (360,200) in Practice and rear Interpret and (40,200) in front Interpret, the expected mirror. Record shares the Practice painter, and Face to face shares the reader controller. |
| B2 | CLOSED | Commands 1 and 3, exit 0 each. The original backwards Hello is unknown and the original held Hello offers Good, but both have `accept:null`. Sure Close now offers a question and never commits, while a sure Got it can. The recorded-reader tests passed all forward signs and all included reverse/held cases. The independent sweep also found no untapped caption when reading every prefix ≥10 frames for original moving-sign negative takes, including No, or for No played forward. |

## New Must

**C1 — The new README's privacy promise is broader than the implementation.** `README.md:73–75` says “Nothing goes back to them” immediately after naming Google and jsDelivr. Those hosts receive asset requests, which expose normal connection and request metadata, even though the app blocks the named usage-report host and there is no evidence that video or hand points are sent. Command 5 shows the model and bundle requests pass through and only the named telemetry host gets a local 204. This is a new claim in the README, not a new camera-data transfer. Narrow it to the data that stays local and explicitly allow ordinary asset-download requests. The similarly broad line in the app's Limits screen predates this diff.

No additional new Must was found in the changed app code. Command 6 checked all 63 original takes against the other active targets and found zero cross-sign Got it cases. This is not a stranger, adaptive-window exhaustiveness or real people test.

## Should

- **D1, README** — `README.md:41–56,61–64,87,97` still presents 9/30, 63 active examples, No as checked, 62/63 held-out Got it and the old Water and caption failures. Update to 8/30, 56 active examples, No watch only, 54/56 Got it with two Close, and this audit's actual statuses. The pinned 141-test and attributed 9-case historical results at lines 33, 86 and 103 are not false as history. Keep their dates if retained.
- **D2, walkthrough** — `WALKTHROUGH.md:37–38,150,168–184,283–311` still presents 9/30, 63 active examples, Hello Close limit .600, 62/63 held-out Got it, the old open A1/B2 examples and three removed camera signs. Hello Close is .514, the cap now considers reversed and held moving takes as well as other signs, Water and Yes each account for one held-out Close, and No is the fourth sign moved from planned camera to watch only. The old snapshot label at line 6 should be updated alongside the content.
- **D3, video** — `VIDEO.md:105–109,139–144,156–164,175–180` scripts 9 camera signs, names only the earlier three removals, says 141 tests/62 of 63 held-out as the current numbers and instructs the speaker to call the two old counterexamples open. Update the narration. The 141 test table is dated and the 9-case fake-camera result is labeled as historical, so neither is confirmation for this SHA.
- **D4, fake-camera Yes coverage** — Command 7 lists 8 positive and 7 wrong-sign cases. Yes's wrong target was No, which is now ineligible and filtered out. Restore a wrong-sign case with a camera-enabled target. Reversed and held Yes tests are valuable but not a substitute for that camera path.
- **D5, live Water margin** — F4 reports one own-clip Close in 9 runs (.181 versus .170), not 9 Got it results. Own-clip Playwright assertions permit Close. The fresh held-out result independently records 6 Got it / 1 Close for Water. Keep the narrower cutoff and describe the miss honestly. No going watch only is the right direction under the round-2 fallback. Its live 1/4 result is builder-reported, not independently replayed.
- **D6, fixture and coverage** — `git diff -U0 6df9166..cba83d3 -- tests/thresholds.test.mjs` exited 0. The diff changes the positive Grab input from the full palindrome to one-way frames 0–14, without relaxing the expected band or numeric assertions. The full palindrome is kept as a negative and asserts uncalibrated, null got and reversed as the closest negative. No existing assertion was weakened. The fixed cadence in `tests/reader.test.mjs:21` is not a real-camera timing test. The suite's cropped overlay case also lacks a nonempty-arcs assertion, so leave direct crop coverage in place if that test is revised.

## Commands and output

1. `node --test tests/camera-lifecycle.test.mjs tests/data.test.mjs tests/gloss.test.mjs tests/match.test.mjs tests/overlay.test.mjs tests/privacy.test.mjs tests/progress.test.mjs tests/router.test.mjs tests/thresholds.test.mjs tests/reader.test.mjs` — exit 0. Output summary: tests 170, pass 170, fail 0, cancelled 0, skipped 0, todo 0.
2. `node eval/thresholds.mjs eval/recordings/sanket-recordings-islrtc.json` — exit 0. Output: `read 63 takes from 1 files; leave-one-take-out`, `8 of 8 signs got limits`, `every calibrated sign: got < lowest negative (other signs, reversed and held takes)`. The 63 inputs include the 7 No takes which do not enter the active 56-take denominator. Six rows are 7/7 Got, Water and Yes each 6/7 Got and 1 Close. Water got/close/lowest .170/.283/.284, Yes .298/.497/.498. Regenerated files unchanged by Git.
3. `node --input-type=module -e <probe 3 below>` — exit 0. Water bands and scores above. `Hello reversed {"hands":true,"accept":null,"pending":null,"unknown":true,"notReady":false}`; `Hello held {"hands":true,"accept":null,"pending":["good"],"unknown":false,"notReady":false}`; `A4 {"counts":[2,3],"people":2,"text":"Recordings of each sign from 2 people.","shipped":{"cameraCount":8,"people":1,"examples":56}}`; `caption counterexamples []`.
4. `node --input-type=module -e <probe 4 below>` — exit 0. Geometry output above, plus (320,180) for all three 16:9 midpoint projections.
5. `node --input-type=module -e <probe 5 below>` — exit 0. Stub returned 200 to storage.googleapis.com and cdn.jsdelivr.net because both requests were forwarded. The guard returned 204 for odml.pa.googleapis.com without forwarding. `forwarded 2`. No outside request or packet capture was made by this probe.
6. `node --input-type=module -e <probe 6 below>` — exit 0. `{"crossSignGot":[]}`.
7. `npx --no-install playwright test journeys/camera-real.spec.mjs --project laptop --list` — exit 0, `Total: 15 tests in 1 file`. This only enumerated tests. No independent live browser run was undertaken while the head's suite shared port 8790 and the same output paths.

### Replay probes

Run each snippet from the pinned repo root as the argument to `node --input-type=module -e`.

**3 — A1, A4, B2**

```js
import fs from 'node:fs';
import {readWindow} from './js/engine/reader.js';
import {matchMoving,recognise} from './js/engine/match.js';
import {applyCameraReadiness} from './js/app.js';
import {examplesText} from './js/screens/limits.js';
const j=p=>JSON.parse(fs.readFileSync(p));
const signs=j('js/data/signs.json'),templates=j('js/data/templates.json'),thresholds=j('js/data/thresholds.json'),takes=j('eval/recordings/sanket-recordings-islrtc.json').takes;
const ctx={signs,templates,thresholds};
const rev=f=>f.slice().reverse(),hold=f=>f.map(()=>f[Math.floor(f.length/2)]);
const water=takes.filter(t=>t.signId==='water').map(t=>{const r=matchMoving(rev(t.frames),'water',ctx);return [t.take,r.band,r.dist.toFixed(5)]});
console.log('water reversed',JSON.stringify(water));
const ex=templates.hello[0].frames;
for (const [k,f] of [['reversed',rev(ex)],['held',hold(ex)]]) console.log('Hello '+k,JSON.stringify(readWindow(f,{ctx,ready:true})));
const minimal=['water','hello'].map(id=>({id,check:'camera'}));
const group=n=>Array.from({length:n},(_,i)=>({...templates.hello[0],person:'p'+i}));
const unequal=applyCameraReadiness(minimal,{water:group(2),hello:group(3)},thresholds);
console.log('A4',JSON.stringify({counts:[2,3],people:unequal.people,text:examplesText(unequal),shipped:(({cameraCount,people,examples})=>({cameraCount,people,examples}))(applyCameraReadiness(structuredClone(signs),templates,thresholds))}));
let counter=[];
for(const t of takes.filter(t=>signs.find(s=>s.id===t.signId).moving)){
for(const [kind,f] of [['reversed',rev(t.frames)],['held',hold(t.frames)],...(t.signId==='no'?[['forward',t.frames]]:[])]){
for(let i=10;i<=f.length;i++){const q=f.slice(0,i),d=readWindow(q,{ctx,ready:true});if(d?.accept){counter.push([t.signId,t.take,kind,i,d.accept,recognise(q.slice(-50),ctx).best.dist]);break}}
}}
console.log('caption counterexamples',JSON.stringify(counter));
```

**4 — B1**

```js
import {createReader} from './js/screens/interpret.js';
import {config,guardFetch} from './js/engine/landmarks.js';
import {drawHands} from './js/screens/practice.js';
globalThis.window={devicePixelRatio:1};
Object.defineProperty(globalThis,'navigator',{configurable:true,value:{mediaDevices:{getUserMedia:async()=>({getTracks:()=>[{stop(){}}]})}}});
globalThis.points=[];
config.bundleUrl='data:text/javascript,'+encodeURIComponent("export const FilesetResolver={forVisionTasks:async()=>({})};export const HandLandmarker={createFromOptions:async()=>({detectForVideo:()=>({landmarks:[globalThis.points],handedness:[[{categoryName:'Right',score:1}]]})})}");
for(const [vw,vh,W,H,rx] of [[640,480,640,480,.5],[640,360,640,360,.5],[640,480,400,400,.8]]){
const arcs=[],g={arc:(x,y)=>arcs.push([x,y]),setTransform(){},clearRect(){},beginPath(){},moveTo(){},lineTo(){},stroke(){},fill(){}};
const canvas={clientWidth:W,clientHeight:H,getContext:()=>g};
const video={videoWidth:vw,videoHeight:vh,readyState:2,currentTime:0,play:async()=>{},requestVideoFrameCallback(cb){this.cb=cb;return 1},cancelVideoFrameCallback(){}};
globalThis.points=Array.from({length:21},()=>({x:rx,y:.5,z:0}));
drawHands(canvas,video,[{points:globalThis.points.map(p=>[p.x*vw/vh,p.y,p.z])}]);const practice=arcs.at(-1);
const r=createReader({video,canvas,signs:[],templates:{},thresholds:{}});
await r.start();video.currentTime+=.04;video.cb();const mirrored=arcs.at(-1);
await r.flip();video.currentTime+=.04;video.cb();const rear=arcs.at(-1);r.dispose();
console.log(JSON.stringify({vw,vh,W,H,rx,practice,mirrored,rear}));
}
```

**5 — C1**

```js
import {config,guardFetch} from "./js/engine/landmarks.js";
const seen=[];
const w={fetch:async u=>{seen.push(u);return new Response(null,{status:200})}};
guardFetch(w);
for(const u of [config.modelUrl,config.bundleUrl,"https://odml.pa.googleapis.com/v1"]) console.log((await w.fetch(u)).status,u);
console.log("forwarded",seen.length);
```

**6 — Cross-sign Practice**

```js
import fs from 'node:fs';
import {matchMoving,matchStill} from './js/engine/match.js';
const j=p=>JSON.parse(fs.readFileSync(p));
const signs=j('js/data/signs.json'), templates=j('js/data/templates.json'), thresholds=j('js/data/thresholds.json');
const takes=j('eval/recordings/sanket-recordings-islrtc.json').takes;
const all=[];
for(const t of takes) for(const s of signs.filter(s=>s.camera&&s.id!==t.signId)){
  const match=s.moving?matchMoving:matchStill;
  const r=match(t.frames,s.id,{signs,templates,thresholds});
  if(r.band==='got') all.push([t.signId,t.take,s.id,r.dist]);
}
console.log(JSON.stringify({crossSignGot:all}));
```

Not checked: real camera playback, real phones and people, stranger accuracy, packet capture and live deployment. These results cover the pinned diff and recorded/fake inputs, not those unmeasured gates. The scopes of previous closed findings were not reopened.

The findings parser check (`python3 -m scripts.advisor.findings check Projects/sanket/AUDIT-r3.md --run Projects/sanket/docs` from the OS root, exit 0 using absolute paths) recognizes C1 as an open Must. It downgrades the S-number bases because this plan uses step headings rather than a requirement table. A4 remains Must under the review brief's explicit false-count rule.

```findings
{"schema":1,"audit_sha":"cba83d368a900912727dcd2de519fb4e06be5601","findings":[
{"id":"A1","tag":"Must","basis":"S3","status":"closed","where":"eval/thresholds.mjs:173","scenario":"All seven original reversed Water takes score above the shipped Got it limit."},
{"id":"A4","tag":"Must","basis":"S6","status":"open","where":"js/app.js:68","scenario":"Two and three people per sign are presented as exactly two for each sign."},
{"id":"B1","tag":"Must","basis":"S3","status":"closed","where":"js/screens/interpret.js:69","scenario":"Practice and reader project aspect-corrected hand points back into the actual crop and mirror."},
{"id":"B2","tag":"Must","basis":"S4","status":"closed","where":"js/engine/reader.js:62","scenario":"A Close now needs a tap and neither original Hello counterexample commits."},
{"id":"C1","tag":"Must","basis":"class:isolation","status":"open","where":"README.md:73","scenario":"The new privacy promise says nothing goes back to external asset hosts even though asset requests reach them."},
{"id":"D1","tag":"Should","basis":"S10","status":"open","where":"README.md:41","scenario":"Readme current coverage, calibration and audit status are stale."},
{"id":"D2","tag":"Should","basis":"S10","status":"open","where":"WALKTHROUGH.md:37","scenario":"Walkthrough current counts, calibration example and audit status are stale."},
{"id":"D3","tag":"Should","basis":"S10","status":"open","where":"VIDEO.md:105","scenario":"Video narration scripts stale coverage, held-out results and open audit cases."},
{"id":"D4","tag":"Should","basis":"S7","status":"open","where":"journeys/camera-real.spec.mjs:32","scenario":"The Yes clip no longer has a wrong-sign browser case."},
{"id":"D5","tag":"Should","basis":"S7","status":"open","where":"RESULT-F4.md:16","scenario":"The builder reports one own-clip Close in nine runs for Water."},
{"id":"D6","tag":"Should","basis":"S7","status":"open","where":"tests/overlay.test.mjs:27","scenario":"The cropped overlay assertion can pass with nothing drawn."}
]}
```
