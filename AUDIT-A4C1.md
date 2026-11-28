PASS

# Sanket split-lane audit — A4 and C1

Reviewed only `ea65fe5b1ed99cb289042c57983b27e42d0e27bf..b0725dff9017ea3edfd00d39cfcd147c59145195` and the A4/C1 rows from `AUDIT-r3.md`. Builder: Claude Opus 5.5 (parent run). Auditor: GPT-6.2 Sol, Codex. The brief is the spec for this split lane.

- **A4 CLOSED.** At `js/app.js:68` the count is the minimum distinct-person count among camera-ready signs. `js/screens/limits.js:29` now renders that number as a lower bound. The actual functions return 2 and render “Recordings of each sign from at least 2 people.” for Water=2 and Hello=3, which holds for both. The router regression test at `tests/router.test.mjs:200` exercises this mixed case, alongside equal and suppressed counts.
- **C1 CLOSED.** `README.md:73`, `WALKTHROUGH.md:89` and `js/screens/limits.js:49` now acknowledge ordinary third-party download requests and restrict the non-transfer claim to camera data and progress. `index.html:19` drops the broad personal-data guarantee and describes the local camera check. `css/base.css:4` requests Google Fonts. `js/engine/landmarks.js:12–18,44–71,159` configures the remote bundle/Wasm/model, intercepts only the named telemetry hostname on the guarded fetch path, and calls the detector on the in-page video. `js/engine/progress.js:42` uses localStorage. The stub probe verifies forwarding and interception, not HTTP headers or live network behavior. The README's separate speech-recognition disclosure remains intact.

**New Musts in this diff:** None. The copy sweep found one stale broad statement in the internal comment at `js/engine/landmarks.js:45–46`. It is not rendered, predates the patch and does not reopen C1. The other match at `js/engine/progress.js:1` describes the local progress store.

## Commands and results

A4 probe (`exit 0`; Node also warns that localStorage has no configured backing file):

```sh
node --input-type=module -e 'import assert from "node:assert/strict"; import {applyCameraReadiness} from "./js/app.js"; import {examplesText} from "./js/screens/limits.js"; const group=n=>Array.from({length:n},(_,i)=>({person:"p"+i,frames:[[]]})); const t={water:group(2),hello:group(3)}; const r=applyCameraReadiness(Object.keys(t).map(id=>({id,check:"camera"})),t,{water:{got:.1,close:.2},hello:{got:.1,close:.2}}); assert.equal(r.cameraCount,2); assert.equal(r.people,2); assert.equal(examplesText(r),"Recordings of each sign from at least 2 people."); console.log(JSON.stringify({water:2,hello:3,people:r.people,text:examplesText(r)}));'
```

```text
{"water":2,"hello":3,"people":2,"text":"Recordings of each sign from at least 2 people."}
```

C1 probe with stub fetch (`exit 0`; no external network calls):

```sh
node --input-type=module -e 'import assert from "node:assert/strict"; import {config,guardFetch} from "./js/engine/landmarks.js"; const seen=[]; const w={fetch:async u=>{seen.push(u);return new Response(null,{status:200})}}; guardFetch(w); const urls=[config.modelUrl,config.bundleUrl,"https://fonts.googleapis.com/css2","https://fonts.gstatic.com/","https://odml.pa.googleapis.com/v1"]; for(const u of urls){const r=await w.fetch(u); console.log(new URL(u).hostname,r.status); assert.equal(r.status,u===urls.at(-1)?204:200);} assert.deepEqual(seen,urls.slice(0,-1)); console.log("forwarded",seen.length);'
```

```text
storage.googleapis.com 200
cdn.jsdelivr.net 200
fonts.googleapis.com 200
fonts.gstatic.com 200
odml.pa.googleapis.com 204
forwarded 4
```

`git grep -niE 'nothing goes back|nothing about .*sent anywhere|nothing about the learner|nothing leaves the browser' b0725df -- js index.html README.md WALKTHROUGH.md` exited 0 and returned only the two comments described above. The broader privacy and transport scan also returned no remaining learner-facing blanket claim. `git diff --check ea65fe5..b0725df` exited 0 with no output.

```sh
node --test tests/camera-lifecycle.test.mjs tests/data.test.mjs tests/gloss.test.mjs tests/match.test.mjs tests/overlay.test.mjs tests/privacy.test.mjs tests/progress.test.mjs tests/router.test.mjs tests/thresholds.test.mjs tests/reader.test.mjs
```

Exit 0. Output summary: `tests 170`, `suites 0`, `pass 170`, `fail 0`, `cancelled 0`, `skipped 0`, `todo 0`. The live checkout advanced to `a382787` during review, changing only `FOLLOWUPS.md`. `git diff --exit-code b0725df -- js tests index.html package.json css clips eval` exited 0 with no output after the run. Copy and source citations are pinned to `b0725df`.

The findings parser exited 0 and confirmed both closures. It reads A4 as effective Should because S6 is a step heading, not a formal requirement ID. This lane treats A4 as Must per the brief, as did round 3.

Not checked: live browser networking, packet capture, or deployment. Shared-context bootstrap had no attached worktree, reported a missing project handoff and truncated its general context. Narrow recall by pinned SHA was complete with no task matches. The auditor card was complete and reported no missing sources.

```findings
{"schema":1,"audit_sha":"b0725dff9017ea3edfd00d39cfcd147c59145195","findings":[
{"id":"A4","tag":"Must","basis":"S6","status":"closed","where":"js/screens/limits.js:29","scenario":"Water from two people and Hello from three are both correctly described as from at least two people."},
{"id":"C1","tag":"Must","basis":"class:isolation","status":"closed","where":"README.md:73","scenario":"The copy acknowledges ordinary asset requests and describes only the named telemetry block and local camera/progress data."}
]}
```

LANE-CHECK PASS b0725dff9017ea3edfd00d39cfcd147c59145195
