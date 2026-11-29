# How Sanket works

A tour of the code, in the order the data moves: a sign clip goes in, a band ("Got it", "Close", "Try again") comes out.
Written for Ishaan to explain to the judges. Every number is from a file in this repo, and the file is named next to it.

This tour matches commit `b0725df`. Where something was measured at an older commit, the text says so.

**The one-line version.** Sanket plays real ISL clips. When you copy a sign, the phone's camera finds 21 points on
your hand, the app tidies them, and it compares them with stored examples of that sign. It answers with one of three
bands. All of this happens inside the browser. There is no server.

Words used below:

- **Landmark or hand point:** one of 21 spots on a hand (wrist, knuckles, fingertips). The finder gives each an x, y and z number.
- **Palm size:** the distance from the wrist to the middle knuckle. The app uses it as a ruler.
- **Distance:** how far apart two hand shapes are, measured in palm sizes. Smaller means more alike.
- **Example (or template):** a stored recording of one sign, turned into hand points.

---

## 1. Clip and lesson data

**What it does.** This is the content. There are 30 signs (20 words and the numbers 1 to 10). Each has a video clip from
the government ISLRTC dictionary. Six lessons in three units teach them, five signs per lesson. Nine of the 30 signs
also have stored examples, so the camera can check them.

**File and function.** `js/data/signs.json`, `js/data/lessons.json`, `js/data/templates.json`,
`js/data/thresholds.json`. They are loaded by `loadData` in `js/app.js`. `applyCameraReadiness` in the same file
decides which signs get the camera check.

**Worked example.** Lesson `l1` is "Hello and Thank you" (`js/data/lessons.json`). Its five signs are Hello, Thank you,
Please, Sorry and Yes. The address `#/lesson/l1/0` is the first clip. Steps 0 to 4 are the five clips, steps 5 to 9 are
the quick quiz, and step 10 is "Lesson done" (`DECISIONS.md`, build choice 5). The 30 clips together are 1.8 MB, after
we re-encoded them to 480p H.264 so Android and Firefox can play them (`DECISIONS.md`, build choice 2; measured with
`du` on `clips/*.mp4`).

The camera signs are Hello and Yes. That is 2 of 30. A sign is checked when `js/data/signs.json` plans a camera check
and `js/data/thresholds.json` gives it a limit. Thank you and Please were camera signs until 29 November 2026. Once a
second person (Ishaan) recorded them, they could not be told apart from each other, so they are watch only now
(`DECISIONS.md` 25). Water, Good, One and Two are watch only: every example of them so far is one signer.
`js/data/templates.json` holds 12 takes each for Hello, Thank you, Please and Yes, from two people: the ISLRTC signer
and Ishaan.

**A judge might ask: "Where do your clips come from, and can you use them?"**
Say: "They are from the ISLRTC dictionary, published by the Government of India on data.gov.in, and deaf signers sign
every clip. ISLRTC's FAQ, question 23, allows use for teaching and ISL technology with credit, and not for sale. Sanket
is free and credits them. We fetched the files from a public copy on Hugging Face. That copy is someone else's upload,
and we name that as a risk." (`CREDITS.md`, `docs/FACTS.md` section 15)

---

## 2. The camera and the hand finder

**What it does.** The page asks the browser for the camera. A free Google tool called MediaPipe Hand Landmarker runs
inside the page. It finds 21 points on each hand, up to 2 hands, many times a second. The video is never uploaded. The
page only keeps the points.

**File and function.** `js/engine/landmarks.js`, function `start(videoEl, onFrame)`. It uses MediaPipe tasks-vision
1.2.3 in VIDEO mode. VIDEO mode means it follows a hand from one frame to the next.

**Worked example.** The finder is a 10.62 MB download: a 7.6 MB model and 3.2 MB of WebAssembly (that is code the
browser runs fast). It comes from Google and jsDelivr. On a simulated Fast 3G connection the camera was ready after
62.9 s. That was measured on an older copy, commit `4c590e9`, by tester T3 (`docs/qa/T3.md`, T3-8). It is a real limit,
so the app now says "up to a minute".

**A judge might ask: "Does the video go to a server?"**
Say: "No. The finder runs in the browser, on the phone. Only the 21 points per hand are used, and they stay on the
device. The one thing that goes out is the browser's speech-to-text in Chrome, and only if you use the microphone."
(`js/screens/limits.js`)

---

## 3. landmarks.js: aspect scaling and the usage-report block

**What it does.** Two small jobs sit in this file besides the finder.

1. **Aspect scaling.** The finder gives x as a share of the picture's width, and y as a share of its height. A phone
   camera is 4:3 and our reference clips are 16:9, so the same hand looks squashed differently. `readHands` multiplies
   every x by width divided by height. After that the points are in true proportions.
2. **The usage-report block.** MediaPipe 1.2.3 sends a usage report (task name and timings) to
   `odml.pa.googleapis.com` every 60 seconds. It has no off switch. We promised nothing leaves the device, so
   `guardFetch` answers that one address on the device with an empty "204" reply. The request never reaches the network.

**File and function.** `js/engine/landmarks.js`: `readHands` and `guardFetch`.

**Worked example.** A 640 by 480 camera has width / height = 1.333. A point at x = 0.5 (the middle) becomes
x = 0.5 x 1.333 = 0.667. Both the live camera and the reference clips go through this, so they match
(`DECISIONS.md`, build choice 17). A test (`tests/privacy.test.mjs`) fires a fetch at the usage address and checks that
nothing is forwarded. It is not a network capture, so we say "blocked in code".

**A judge might ask: "How do you know nothing is sent?"**
Say: "We found one request that MediaPipe makes on its own. We block it in code, and a test checks the block. I would
call that tested in code, not proven on the wire. The fonts and the hand finder files are downloaded from Google and
jsDelivr. Like any download, those requests show them the device's internet address, but nothing from the camera
and none of the learner's progress goes to them."

---

## 4. normalise.js: making hands comparable

**What it does.** A big hand close up and a small hand far away must look the same. So the app:

1. moves the wrist to the centre (0, 0, 0),
2. divides everything by the palm size,
3. mirrors left hands to look like right hands,
4. packs the result into one list of 132 numbers (a "vec").

The 132 are 129 numbers of hand shape (two hands of 63 each, plus 3 for where hand B sits) and 3 numbers for where the
hand is in the picture, which only moving signs use.

**File and function.** `js/engine/normalise.js`, function `normalise` (and `toVec`).

**Worked example (run on this commit).** Take a hand with the wrist at (0.40, 0.60) and the middle knuckle at
(0.40, 0.40). The palm size is 0.20. The index fingertip is at (0.46, 0.30). Move the wrist to zero, and the tip is at
(0.06, -0.30). Divide by 0.20 and it is (0.30, -1.5). Now make the same hand twice as big and move it. The tip is again
(0.30, -1.5). Same hand shape, same numbers.

**A judge might ask: "Why not just compare the raw points?"**
Say: "A raw point depends on how far you stand and where your hand is in the picture. Moving the wrist to zero and
dividing by palm size removes both. What is left is the shape."

---

## 5. match.js: comparing with the examples

**What it does.** It has two paths, one for still signs and one for moving signs.

**Still signs (none are camera signs in this cut; Good, One and Two were).** Each live frame is compared with every stored example, using that example's best
frame. The app takes the 3 nearest examples (`K_NEAREST` is 3) and averages their distances. The take's score is the
median frame's score. That is "nearest neighbours": the sign is judged by its closest known examples.

**Moving signs (Hello and Yes; Thank you, Please, Water and No were camera signs before).** Signing speed changes, so the app lines the frames up with
**DTW** (dynamic time warping: it stretches and squeezes time to find the best match between two sequences). Details:

- Every take is resampled to 30 frames (`DTW_FRAMES` in `js/engine/dtw.js`).
- DTW may only shift frames by 6 steps (`DTW_BAND`).
- It also scores **the wrist path**, meaning where the wrist travels. Without it, a sign held still or played backwards
  could look right frame by frame. Each frame's distance is
  `sqrt(shape^2 + (0.4 x wrist gap / path size)^2)`. The 0.4 is `PATH_WEIGHT` (it was 0.75; at 0.75 the path outweighed
  the hand shape and a second person never matched, `DECISIONS.md` 25) and the path size is never less than 0.5 palm
  (`PATH_FLOOR`). One frame's path cost is capped at 0.8 (`PATH_CAP`, 2 x 0.4).
- **Rest pose cut.** The ISLRTC clips start and end with the arm rising into view and dropping out of it. A learner
  starts with the hand already up, so those frames never matched. `eval/rest_pose.mjs` cuts the frames at each end where
  the wrist is more than 1 palm below its middle position, and always keeps at least half the take.
- **Best window.** A 2 second capture holds the hand rising before the sign and dropping after it, but the stored
  examples are cut to just the sign. `liveWindows` tries cutting up to 0.3 off each end in steps of 0.1, keeps at least
  half, and the best score wins. That gives 15 windows for a 30 frame take.
- The hand finder sometimes flips Left and Right on single frames. `oneSide` puts each frame back before the path is read.

**File and functions.** `js/engine/match.js`: `matchStill`, `matchMoving`, `liveWindows`, `oneSide`, `recognise`.
`js/engine/dtw.js`: `dtw`, `resample`.

**Worked example.** The live Hello take scored 0.371 on the whole 2 seconds, which is "Close". On its best window it
scored 0.164, which is "Got it" (`DECISIONS.md`, decision 24). The window search cannot rescue a bad take: a hand held
still, or a sign played backwards, is still wrong in every window (`tests/match.test.mjs`).

**A judge might ask: "Is this machine learning?"**
Say: "It is a comparison, not a trained network. We keep recorded examples, measure how far your hand is from them, and
set limits by testing. The benefit is that I can explain every number. The cost is that it only checks the 2 signs whose
examples could be told apart."

---

## 6. Thresholds and the three bands

**What it does.** A distance becomes a band using two limits per sign.

- distance at or under the first limit (`got`): **Got it**
- at or under the second (`close`): **Close**, and the app shows one tip
- above that: **Try again**
- fewer than half the frames had a hand (`MIN_SEEN` 0.5): **"I can't see your hands"**, never marked wrong

**File and function.** `js/engine/match.js`, function `bandFor`. The limits are made by `eval/thresholds.mjs` and saved
in `js/data/thresholds.json` (the same numbers are in `eval/thresholds.json`).

**How the limits are set.** With two or more people recorded (now the ISLRTC signer and Ishaan), the script leaves one
person out at a time and scores their takes against the other person's examples. `got` is the 90th percentile of those
held-out distances, kept under 0.9 times the closest other sign. `close` is at least 1.3 times `got`. With only one
person it leaves one take out instead and uses a stricter rule (3 times the spread, under 0.6 times the closest other
sign, at most 0.3). Each moving take is also scored played backwards and held still (`NEGATIVES`). Those scores are
reported but no longer hold the limit down (`GATE_NEGATIVES` is false, `DECISIONS.md` 25). Limits are rounded down.
A sign that cannot be told apart from another sign is marked uncalibrated and is not checked (`DECISIONS.md`, decisions
14 and 20).

**Worked example (`js/data/thresholds.json`).** Hello has `got` 0.51 and `close` 0.67. Its closest other sign is 0.671
away, so `close` stops just under it. Yes has `got` 0.469 and `close` 0.61, and its closest other sign is 0.898 away.
Leaving one person out at a time, Hello read "Got it" 10 of 12 times and "Close" 2 times, and Yes the same
(`heldOutGot` and `heldOutClose` in `eval/thresholds.json`). Thank you and Please are uncalibrated: across the two
people, each one's closest other sign was the other (0.516 and 0.467 away), and no limit kept them apart.

**Read this part honestly.** Two people is a small test. Each number is one person scored against one other person: the
ISLRTC signer against Ishaan's examples, and Ishaan against the ISLRTC signer's. A stranger the app never saw is not
measured, and will likely score worse (`DECISIONS.md`, decision 14). And since `DECISIONS.md` 25, a sign done backwards or
held still is no longer kept out of "Got it".

**A judge might ask: "How accurate is it?"**
Say: "I recorded myself next to the dictionary signer. Scoring each of us against only the other's examples, Hello and
Yes read 'Got it' 10 of 12 times and 'Close' the other 2. That is two people, so I cannot give you an accuracy for a
stranger yet. That is the next thing to measure."

---

## 7. tips.js: one tip for a "Close"

**What it does.** When the band is "Close", the app finds which finger is furthest from the example and says what to do
with it. Fingers checked: thumb, index, middle, ring, pinky. For a moving sign, if the hand path is the problem, the tip
is "Move your hand along the path in the clip" (`PATH_TIP` in `js/engine/match.js`).

**File and function.** `js/engine/tips.js`: `worstFinger`, `fingerErrors` and `tipText`.

**Worked example.** `tipText` compares how far the finger tip reaches from the wrist, in palm sizes. If your index finger
reaches more than 0.12 palm further than the example, it says "Bend your index finger more". If it reaches 0.12 less, it
says "Straighten your index finger a little". Inside 0.12, it says "Check where your index finger points".

**A judge might ask: "Does the tip always help?"**
Say: "It is a guess from the finger that is furthest off, and I have not tested it with beginners. A wrist-only error can
blame the thumb, which is a listed gap." (`FOLLOWUPS.md`, A11)

---

## 8. gloss.js: speak to sign

**What it does.** You type or say a sentence. The app turns it into a list of ISL words in ISL order, then plays a clip
for each. Steps: drop filler words like "is" and "the", move the question word to the end, match aliases, plurals and
synonyms to a sign, and show any word that has no clip as plain text on a card ("no sign for this word yet").

**File and function.** `js/engine/gloss.js`, function `gloss(sentence, signs)`. Speech to text is the browser's own
(`js/screens/speak.js`); typing always works.

**Worked example (run on this commit).** `gloss("Where is your book?", signs)` returns YOUR, BOOK, WHERE. "Is" is
dropped, WHERE moves last, and WHERE is the only one of the three with a clip (`signId: "where"`). YOUR and BOOK show as
text cards. The rule is simple, and a deaf signer has not checked it. The app calls it a simple rule. There are 10
example sentences in `js/data/sentences.json`.

**A judge might ask: "Is putting the question word last real ISL grammar?"**
Say: "It is one simple rule from our research, not a full grammar. A deaf signer has not checked it yet. The app labels it
as a simple rule and never calls itself a translator."

---

## 9. progress.js: covered versus checked, and the streak

**What it does.** It saves your progress in the browser's own storage (`localStorage`, key `sanket.v1`), with no account.
Two ideas are kept apart:

- **Covered ("learned"):** you went through the sign in a lesson. This unlocks the next lesson.
- **Checked ("shown"):** you got the quiz answer right, or the camera said "Got it". Only these count as signs you have
  shown you can do. Pressing Next or Skip only never counts.

The **streak** counts one finished lesson per calendar day. Same day: no change. Next day: plus 1. A gap: back to 1. The
daily goal is 10 minutes (`DAILY_GOAL_MINUTES`).

**File and function.** `js/engine/progress.js`: `createProgress`, `touchStreak`, `dayKey`.

**Worked example.** Finish a lesson on 27 November and the streak is 1. Finish another on 28 November and it is 2. Skip
29 November and finish one on 30 November: it is 1 again. If the browser refuses to save (a full or blocked store), the
current tab keeps its copy so a lesson does not vanish (`AUDIT-r2.md`, A8, closed).

**A judge might ask: "What if someone cheats by skipping?"**
Say: "Skipping unlocks the next lesson but adds nothing to 'signs checked'. Only a correct quiz answer or a camera 'Got
it' counts. The streak only needs one finished lesson a day, so it is a habit counter, not a skill score."

---

## 10. The router

**What it does.** The app is one page. The address after `#` says which screen to show, for example `#/lesson/l1/0` or
`#/practice/hello`. The router reads the address, loads that screen's file, and draws it. Reload keeps your place because
the place is in the address.

**File and function.** `js/app.js`: `ROUTES` (14 routes), `parseHash`, `createRouter`.

**Worked example.** `#/lesson/l1/3?next=x` becomes the screen `lesson` with the parts `l1` and `3`. A broken address like
`#/%E0%A4%A` used to leave a blank page; `parseHash` now keeps the broken part as typed and shows a calm message
(`js/app.js`; found by tester T3, `docs/qa/T3.md`, T3-1). If a slow screen finishes after you have already moved on, a
"render number" check drops it, so an old screen cannot draw over a new one (`AUDIT-r2.md`, A9, closed).

**A judge might ask: "Why no framework?"**
Say: "Plain JavaScript modules, no build step. It runs from any folder and on GitHub Pages as a pile of files. Adding a
screen is one line in the route list and one file."

---

## What it cannot do yet

From `FOLLOWUPS.md`, `AUDIT-r2.md` and `js/screens/limits.js`. Say these out loud. They are in the video too.

**What the camera check is missing**

- It does not see your face or body, which are part of a sign.
- It cannot follow fast two-hand signs where the hands touch or cross. No camera sign uses two hands today
  (`FOLLOWUPS.md`, A11 and A12).
- It has no letters, because there are no letter clips (`docs/FACTS.md`, section 6).
- Examples are from one signer. No stranger test, no same-person test, and no phone frame-rate test has been run
  (`js/data/results.json` is still all `null`).
- A deaf ISL signer has not yet checked the hand notes, the grammar rule, or the app.

**Findings from the independent code audit.** Round 2 (`AUDIT-r2.md`, at `6df9166`) found four Musts. Round 3
(`AUDIT-r3.md`, at `cba83d3`) re-checked them:

- **A1, closed:** a backwards Water used to score "Got it" on 3 of 7 takes. Calibration now keeps `got` under every
  reversed and held take, and all 7 reversed Water takes read "Try again" (.284 to .390 against a `got` of .170).
- **B1, closed:** the hand overlay lands on the real hand in Practice and Interpret.
- **B2, closed:** in Interpret a word is written only on a sure "Got it". A "Close", or a "Got it" with a runner-up, asks
  "Was it X?" or "Was it X or Y?" and waits for a tap (`js/engine/reader.js`, `decideRead`).
- **A4 and C1, closed:** the audit found the "people per sign" count wrong when signs have uneven coverage, and the
  README privacy line too broad. Both were fixed at `b0725df`, and the check of that fix (`AUDIT-A4C1.md`) closed both.

**Smaller gaps** (`FOLLOWUPS.md`)

- No offline mode: reloading offline shows Chrome's error page (T3-7).
- The first camera load is a 10.62 MB download from outside hosts (T3-8).
- The streak day is the device's calendar day, not India time (A15).
- The microphone has no note that Chrome sends speech to Google for text (A17).
- 5 of the 10 example sentences start on a "no sign for this word yet" card (T2-5).
- Some screens scroll sideways at 320 px wide (T3-5).

### The signs that are watch only

We planned 12 camera signs. 2 still have the check. The ones below were moved to "watch only" after real tests, because the check could not be trusted. Water, Good, One and Two are watch only because every example of them is one signer.

| Sign | Why it is watch only | Source |
|---|---|---|
| **Bad** | The clip is fast and blurred, and the hand is small at the edge of the frame. The hand finder sees too few frames, so it answers "can't see". | `DECISIONS.md`, decisions 16 and 19 |
| **Three** | It cannot be told apart from Two. A live Three scored 0.27 against a "Close" limit of 0.21, and widening the limit would let Two pass as Three. | `DECISIONS.md`, decisions 16 and 19 |
| **Food** | The fingers tap the mouth while the wrist stays still. A hand held still still read "Got it" (0.20 to 0.27), so the check could not tell the sign from a still hand. | `DECISIONS.md`, decision 18 |
| **Thank you, Please** | Moved on 29 November 2026, after a second person (Ishaan) recorded them. Across two people each was closest to the other, and no limit kept them apart. | `DECISIONS.md` 25 |
| **No** | Moved in the F4 fix (`cba83d3`). The limit that keeps a backwards No out was so tight that No's own clip read "Got it" only 1 time in 4. | `RESULT-F4.md` |

Sorry, Help and Teacher are watch only for another reason: the clips use two hands (`DECISIONS.md`, build choice 3).

---

## Where to look in the repo

| Part | File |
|---|---|
| Data loading, router | `js/app.js` |
| Hand finder | `js/engine/landmarks.js` |
| Tidy points | `js/engine/normalise.js` |
| Compare and bands | `js/engine/match.js`, `js/engine/dtw.js` |
| One tip | `js/engine/tips.js` |
| Speak to sign | `js/engine/gloss.js` |
| Progress and streak | `js/engine/progress.js` |
| Reader decisions (Interpret) | `js/engine/reader.js` |
| Make examples and limits | `eval/clip_recordings.mjs`, `eval/build_templates.mjs`, `eval/thresholds.mjs` |
| Tests | `tests/` (152 pass, 0 fail, 7 skipped, 10 files at `339d9ad`; browser suite 70 passed, 0 skipped, 0 failed), `journeys/` (browser journeys) |
