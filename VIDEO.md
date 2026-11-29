# Video script: Sanket (target 3 minutes 55 seconds)

The hackathon wants 2 to 5 minutes (`docs/FACTS.md`, section 0). This outline is about 3:55, so it has room to spare. Say
the lines in your own words. The drafts are short on purpose.

**Before you record**

- Run the app: `python3 -I tools/serve.py` in the repo, then open `http://127.0.0.1:8790/` in Chrome. Use the live link
  `https://ishaanjayaswal-dotcom.github.io/sanket/` once it is on. Every address below is the part after the first `/`.
- Record the camera parts in Chrome on the laptop, in the phone view. On an iPhone every browser, Chrome included, runs
  Apple's WebKit engine. On WebKit at iPhone size the lesson, dictionary and Speak journeys pass and the hand finder
  loads, but the live camera has not been tested there (the test browser cannot fake a camera on WebKit). Use the
  iPhone for the camera only if `#/practice/hello` shows "Hand seen" on it first. Safari is not promised
  (`DECISIONS.md`, decision 6).
- The camera needs the page on `https://` or `127.0.0.1`. The first camera start downloads the hand finder (10.62 MB).
  Open `#/practice/hello` once before recording so it is ready (`docs/qa/T3.md`, T3-8).
- Do not say any number that is not in this file.

---

## 1. The problem (0:00 to 0:20)

**On screen:** the Learn home, `#/`. Cut to two big numbers on a plain card: 339 and 1 in 5.

**Address:** `#/`

**Say:**
"India counted 5,071,007 people with a hearing disability in 2011. The government's directory for 2021 to 22 lists 339
certified sign language interpreters. That is about one interpreter for every 15,000 people. And a 2014 government survey
found about 1 in 5 deaf children aged 6 to 13 out of school, against about 3 percent of all children that age. Most
families do not know sign language. So I built Sanket."

**Sources (put on the card in small text):**

- 5,071,007 people with a hearing disability, 339 certified ISL interpreters, about 1 per 15,000: `docs/FACTS.md`, section 1,
  from `research/pain-facts.md` (the 2011 census and the government interpreter directory, 2021 to 22).
- About 1 in 5 deaf children aged 6 to 13 out of school, against about 3 percent of all children that age: `docs/FACTS.md`,
  section 1 (a 2014 government survey).

---

## 2. A lesson (0:20 to 0:50)

**On screen:** phone view. Open lesson 1, play the Hello clip, tap the slow button, read the hand notes.

**Address:** `#/lesson/l1/0`

**Say:**
"Sanket is an app that teaches Indian Sign Language to the hearing person: a parent, a classmate, a teacher. Every clip is
a real deaf signer from the government's ISLRTC dictionary. Here is Hello. I can slow it down and replay it. Under it are
hand notes. We wrote them from the clips, and a deaf signer has not checked them yet, so the app says so. There are 30
signs, in 6 lessons of 5 signs each."

**Facts:** 30 signs, 6 lessons, 5 signs each: `js/data/signs.json`, `js/data/lessons.json`. Hand notes are marked
unchecked: `DECISIONS.md`, build choice 10.

---

## 3. The quiz (0:50 to 1:10)

**On screen:** step through the five clips, then the quick check. Pick a wrong answer once, then a right one.

**Address:** `#/lesson/l1/5` (the first quick-check step; steps 0 to 4 are the clips)

**Say:**
"After the clips there is a quick check. The clip plays, and I pick the word. The app covers the word printed on the
clip, so it cannot give the answer away. Only a right answer counts as 'checked'. Pressing Skip unlocks the next lesson
but does not count as knowing the sign."

**Facts:** quick check covers the printed label: `DECISIONS.md`, build choice 9. Covered versus checked: `AUDIT-r2.md`, A10.

---

## 4. Camera practice: Got it and Try again (1:10 to 1:55)

**On screen:** phone view. Open practice for Hello, start the camera, the 3-2-1 count, sign Hello for about 2 seconds.
Show "Got it". Then do it again with the wrong sign, or hold your hand still. Show "Try again" or "Close" with one tip.
Then cover the camera to show "I can't see your hands".

**Address:** `#/practice/hello`

**Say:**
"This is the part nobody has for Indian Sign Language: the camera checks you. I press start, the app counts 3, 2, 1 and
watches for about 2 seconds. I sign Hello. 'Got it.' Now I hold my hand still. 'Try again.' If I get close, it says
'Close' and gives one tip, like 'Bend your index finger more'. If my hand is out of view, it says 'I can't see your
hands'. It never marks me wrong for that. And the video stays on my phone."

**Facts:** 3-2-1 and about 2 s: `js/screens/practice.js` (`COUNT_FROM` 3, `CAPTURE_MS` 2000). Three bands and cannot-see:
`js/engine/match.js`. Tip wording: `js/engine/tips.js`.

**Only 2 signs have the camera check:** Hello and Yes. Demo one of those two. Thank you, Please, Water, Good, One and
Two show clips only: their page has no "Try it on camera" button, and that is on purpose (section 7).

**Caution:** a live demo can miss. Record two takes and keep the best, but do not fake the screen. If "Got it" does not
show, say so and move on. Do not show a sign held still or done backwards as a check: since `DECISIONS.md` 25 it can read "Got it".

---

## 5. Interpret: speak to sign (1:55 to 2:20)

**On screen:** open Speak. Type "Where is your book?" (or tap the mic in Chrome). Show the clips play in order, with a
text card for the words that have no clip.

**Address:** `#/speak`

**Say:**
"Now the other direction. I can type or speak a sentence. Chrome sends the sound to Google to turn it into text, so
typing always works. Sanket drops small words and moves the question word to the end. 'Where is your book' becomes YOUR,
BOOK, WHERE. It plays a clip for each word it has, and shows plain text for a word it does not. 'Interpret' is a helper.
It is not a translator, and it says what it knows."

**Then (5 seconds):** show `#/interpret` for the camera reading side: "The other way, the camera can read one of the 2
signs it checks. It only writes a word when it is sure, and otherwise asks 'Was it A or B?' and waits for my tap."

**Facts:** the gloss example was run on this repo (`js/engine/gloss.js`, `gloss("Where is your book?", signs)`). Speech
goes to Google in Chrome: `docs/FACTS.md`, section 8. 2 camera signs: `js/data/thresholds.json` (Thank you and Please are uncalibrated). Only a sure "Got it" writes a word: `js/engine/reader.js`, `decideRead`.

---

## 6. How the camera check works (2:20 to 2:50)

**On screen:** the camera practice screen with your hand in view, so the 21 hand points show.

**Address:** `#/practice/hello`

**Say:**
"Here is how it works, in four steps. One: a free Google tool called MediaPipe finds 21 points on each hand, inside the
browser. Two: the app tidies the points, so a small hand far away looks the same as a big hand close up. Three: it
compares them with stored examples of that sign. A still sign is compared with its nearest examples. A moving sign is
compared with time stretched, which is called dynamic time warping, and it also checks where the wrist travels. Four: the
distance becomes Got it, Close, or Try again. It is not a trained model. It is a comparison, so I can explain every
number."

**Facts:** 21 points per hand, up to 2 hands: `js/engine/landmarks.js`. Steps match `js/engine/README.md`. DTW and wrist
path: `js/engine/match.js`, `DECISIONS.md` decision 18.

---

## 7. The limits, said plainly (2:50 to 3:10)

**On screen:** the Dictionary, where every sign the camera does not check says "Watch only".

**Address:** `#/dictionary`

**Say:**
"Here is what it cannot do. It checks 2 of the 30 signs: Hello and Yes. It does not see your face or body, and those are part of a
sign. It cannot follow fast two-hand signs. It has no letters. Thank you and Please are watch only because, with two people recorded, they looked too much alike.
Water, Good, One and Two are watch only, because every
example I have of them is one signer, the ISLRTC clip, and I have not tested them on anyone else. Bad, Three, Food and No
are watch only too: the finder cannot see the hand in Bad, Three looks like Two, Food reads Got it even when I hold my
hand still, and No's own clip passed only 1 time in 4 once I made it reject No played backwards. And it is not a human
interpreter."

**Facts:** 2 of 30: `js/data/thresholds.json`. Watch-only reasons: Thank you and Please, `DECISIONS.md` 25; Water, Good, One and Two, one signer only and untested on
anyone else (this cut); `DECISIONS.md`, decisions 16, 18 and 19 for the others; No: `RESULT-F4.md`. Everything else:
`README.md`, "What works".

---

## 8. The test numbers (3:10 to 3:30)

**On screen:** a simple two-column card: "Measured" and "Not measured". Keep it on screen for the whole section.

**Address:** none. The app no longer has a test table page (removed 29 Nov), so show the card as a slide.

**Say:**
"The numbers I actually measured. 152 automatic tests pass and 7 are switched off, on purpose. I recorded myself next to
the dictionary signer, and scoring each of us against only the other's examples, Hello and Yes read 'Got it' 10 of 12
times and 'Close' the other 2. That is two people, not a stranger test. The first page is 0.16 MB. The hand
finder is a 10.6 MB download, and on slow 3G the camera took 63 seconds to be ready. And what I have not measured: a
stranger signing, a second person signing, speed on a phone, and a full lesson on the live link. Those say 'not measured'."

| Number | Value | Where it comes from |
|---|---|---|
| Automatic tests | 152 pass, 0 fail, 7 skipped (not passes), 10 files | `npm test` on this repo, run at `339d9ad` |
| Whole browser suite | 70 passed, 0 skipped, 0 failed | `npm run journeys`, run at `339d9ad` |
| Leave one person out (2 people) | Hello 10 of 12 "Got it", 2 "Close"; Yes 10 of 12 "Got it", 2 "Close" | `eval/thresholds.json`, `heldOutGot` and `heldOutClose` for hello and yes |
| First page load, phone | 0.16 MB, 18 requests | `docs/qa/T3.md`, measured at `4c590e9` |
| Hand finder download | 10.62 MB | `docs/qa/T3.md`, T3-8, at `4c590e9` |
| Camera ready on Fast 3G | 62.9 s | `docs/qa/T3.md`, T3-8, at `4c590e9` |
| Stranger test, 2 camera signs (target 8 of 10) | **not measured** | `js/data/results.json` is `null` |
| Same-person test (target 9 of 10) | **not measured** | `js/data/results.json` is `null` |
| Wrong sign on purpose (target 0 of 4) | **not measured on people** | `js/data/results.json` is `null` |
| Speed on a phone (target 15 frames a second) | **not measured** | `js/data/results.json` is `null` |
| 10 test sentences | **not run as a table** | `js/data/results.json` is `null` |
| A full lesson on the live link | **not measured** | `js/data/results.json` is `null` |

**Careful with one more number.** The fake-camera journey (`journeys/camera-real.spec.mjs`) plays each sign's own clip
into the camera. In a laptop run at `b0725df`, when 8 signs had the camera check, all 8 own clips read "Got it" and all 8 wrong signs read
"Try again". The 4-sign cut has not had that run, so do not say it unless you run the journey first (`sh eval/make_y4m.sh`)
and read the table yourself. Water is watch only now; its own clip read "Close" once in 9 laptop runs (.181 against .170). The older "9 of 9" in `AUDIT-r2.md` was 9 signs at an older commit, so skip it.

**Also say it:** the independent code audit ends with 0 open Must findings. Round 3 (`AUDIT-r3.md`, at `cba83d3`)
closed the backwards Water, the overlay and the "Close becomes a word" problems. Two more (the people count and the
privacy line) were fixed at `b0725df`, and the check of that fix (`AUDIT-A4C1.md`) closed both. Smaller gaps are
listed in `FOLLOWUPS.md`; say that it is not tested on strangers yet.

---

## 9. What comes next (3:30 to 3:42)

**On screen:** the `#/record` page, then the dictionary.

**Address:** `#/record`

**Say:**
"Next: record examples with more people, so I can finally run the stranger test. Then a deaf ISL signer must check the
hand notes and the grammar rule. After that, letters, more signs, and working offline."

**Facts:** the record page and the stranger test: `docs/FACTS.md`, sections 12 and 14. Offline and the rest:
`FOLLOWUPS.md` (T3-7). A deaf signer check is not done: `docs/FACTS.md`, section 15.

---

## 10. Credits and the AI tools (3:42 to 3:55)

**On screen:** the Credits card on the You screen.

**Address:** `#/you`

**Say:**
"Every clip is from the ISLRTC dictionary, published by the Government of India, signed by deaf signers. Hands are found
with Google's MediaPipe. I directed this project, I reviewed it and I made the choices. AI tools wrote the code. Claude
Opus and Sonnet wrote the app, GPT Sol audited it, Gemini drew the plan diagrams, and Claude Fable ran the work. They are
all named in the README. I can explain every part."

**Facts:** credits: `CREDITS.md`. AI tools and what each did: the README, "AI tools" section.

---

## If you run long

Cut in this order: the Interpret camera side (5 s), the quiz detail (10 s), the sources on the first card. Keep the
limits and the "not measured" lines. They are what make the rest believable.
