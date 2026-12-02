# Follow-ups (Should and Nice: they do not block shipping)

From the S7 audit (AUDIT.md at 4c590e9). Each one is a named limit until it is fixed.

| id | from | what | why it waits |
|---|---|---|---|
| A11 | audit | Two-hand poses: dominant and off hand can swap slots; a wrist-only error blames the thumb | no camera sign uses two hands today |
| A12 | audit | Interpret: one window of one hand against a two-hand template marks the reader not ready for good | no camera sign uses two hands today |
| A13 | audit | DTW: unequal lengths and single-frame inputs give Infinity or throw | runtime always compares 30 with 30 frames |
| A14 | audit | thresholds report: folds with no template are not reported apart; the visibility gate counts frames differently from the template builder | report wording; the limits themselves are fixed under A5 |
| A15 | audit | Streak day is the device's calendar day, not IST; a corrupt saved store drops writes; a locked lesson can be finished by typing the address | the demo device is in IST; the address trick is not a learner's journey |
| A16 | audit | Tests share the normalisation they test; no left-handed signer case; the Interpret "sure word" journey injects HTML | the S6-prep real-hands journey and stranger test cover the live path |
| T1-2 | tester T1 | Lesson done says "0 of 4 camera checks passed" to a learner who never tried the camera, and hides the quiz score | partly changed by A10 (covered vs checked); re-test |
| T1-3 | tester T1 | You page is cut off on the right at 320 px | polish pass after the Musts |
| T1-4 | tester T1 | Sign page cramped at 768 px; the "Camera check" tag is cut off | polish pass |
| T1-5 | tester T1 | The sign page's back arrow always goes to the plain Dictionary | browser Back works |
| T1-6 | tester T1 | With the Numbers chip on, searching "hello" says the sign does not exist | polish pass |
| T1-7 | tester T1 | Next and Skip only still counts a lesson as covered and adds to the streak | by design after A10: covered unlocks, only checked signs count as shown |
| T1-8 | tester T1 | The Interpret tab asks for the camera as soon as it opens | polish pass: ask on a tap |
| T1-9 | tester T1 | Minutes round up to at least 1 per lesson | polish pass |
| T1-10..17 | tester T1 | Nice: resume mid-lesson, streak-ended note, "2 days" grammar, first letter of the printed word, title focus box, Google Fonts on every visit, locked-lesson hint, "thankyou" search | Nice never blocks |
| T3-5 | tester T3 | Sideways scroll at 320 px on speak, interpret and You | polish pass |
| T3-6 | tester T3 | Landscape phone (844x390) uses the laptop layout; speak scrolls sideways | polish pass |
| T3-7 | tester T3 | No offline support: reloading offline shows Chrome's error page | a service worker is new scope |
| T3-8 | tester T3 | The hand finder is 10.6 MB from outside hosts; the camera was ready after 62.9 s on Fast 3G | the copy now says "up to a minute"; self-hosting the model is later |
| T3-9 | tester T3 | ui_probe: 18 Should findings (15 text-size spread, 1 long line, 2 near-empty practice) | polish pass |
| T3-10 | tester T3 | Dictionary chips at 320 px start off screen with no hint that they scroll | polish pass |
| T2-3 | tester T2 | Face to face, phone, camera blocked: icon over the pills, no instruction | mostly fixed with T3-4 (29c6c65); re-test |
| T2-4 | tester T2 | Record accepts five takes with 0% hands and offers the download | build_templates skips takes under its visibility gate; tell the recorder to redo low takes |
| T2-5 | tester T2 | 5 of the 10 example sentences start on a "no sign for this word yet" card | polish: reorder or pick sentences that start with a known sign |
| T2-8..12 | tester T2 | Nice items in docs/qa/T2.md | Nice never blocks |
| D5 | audit r3 | Water's own clip read Close once in 9 laptop runs (.181 against got .170); held-out Water 6 Got, 1 Close | the narrower limit is what keeps reversed Water out; re-tune on the p1 to p3 recordings |
| D6 | audit r3 | reader.test uses a fixed frame cadence, not real-camera timing; the cropped overlay test lacks a non-empty-arcs check | the camera-real journey covers live timing |
| F4-No | F4 | No is watch only: a limit that keeps reversed No out read No's own clip Got only 1 of 4 | re-test with the p1 to p3 recordings |
| A17 | audit | `#/%ZZ` crashes the router; the microphone has no note that the browser may send speech away for recognition | small; queued right after the Must fixes |
| R1 | result screen cut, 2 Dec 2026 | "You vs the clip" replay: after a try, show the learner's own hand drawing beside the clip so the result is something they can see, not only a word | the cut (js/screens/practice.js) was remove-only by his go; the replay is new scope. `bands()` in js/ui/kit.js is now unused by any screen; drop it with the replay or keep it for the You page |
