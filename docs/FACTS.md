# FACTS: Sanket, an app to learn and use Indian Sign Language (ISL)

The only source for the Scribe. Every number has its unit and where it came from. "Research" means the five reports in
`research/` written on 2026-11-28. "Plan" means a target we set, not something measured yet. Nothing here has been
built or run yet.

## 0. What this is

- Sanket is a web app for the DAIS HackED 2026 hackathon (Junior section, grades 6 to 10).
- Hackathon facts (from the organisers' slides): building started Saturday 28 November 12:00 PM IST. Submissions close
  Sunday 29 November 12:00 PM IST. Teams of 1 to 4. No paid tools are needed. Score is out of 30: 15 for the idea, 15
  for what is built. A video of 2 to 5 minutes and a public GitHub repo are submitted through one form.
- The problem prompt picked: SDG 4 Quality education, prompt 4.1 "Learning in a language you don't speak".
- Builder: Ishaan (13, grade 9) with AI agents. The rules allow AI tools; the team must say which ones and be able to
  explain everything.

## 1. The problem (all from research/pain-facts.md and research/pain-voices.md)

- India's 2011 census counted 5,071,007 people with a hearing disability.
- The government directory for 2021-22 lists 339 certified ISL interpreters. That is about 1 listed interpreter for
  every 15,000 people the census counted.
- A 2014 government survey found about 1 in 5 deaf and hard-of-hearing children aged 6 to 13 out of school, against
  about 3 percent of all children that age.
- Many deaf schools teach by speech and lipreading. Teachers often do not know sign language.
- Real quote. Sabah Sayyad, a deaf student in Mumbai, to Scroll.in, 22 March 2023: "The teachers didn't know sign
  language."
- Real quote, same student: "When we go for family functions, everyone present doesn't know ISL, so we are left out of
  conversations."
- "More than 90 percent of deaf children are born to hearing parents" is a United States figure, not an Indian one. We
  label it as an assumption for India.
- ISL is its own language. It has a two-handed alphabet. Its word order is not English or Hindi. American Sign
  Language apps teach a different language.
- The government ISL dictionary has 10,000 signs to watch. It never checks if the learner signed correctly.

## 2. What exists today, and the gap (research/apps-learning.md, research/apps-interpret.md)

- Sign Learn (the government ISL dictionary app): video lookup only. 3.38 stars from 26 ratings on the India App Store.
- ISL Journey: the only ISL course found. 3.5 stars from 194 reviews on Google Play. No camera check.
- ISL Connect: turns text and voice into a 3D avatar signing. It does not teach.
- Lingvano and ASL Bloom: good lesson design, but British and American sign languages. Reviewers complain about
  paywalls in the middle of the course.
- fingerspelling.xyz: a camera checks your hand shape, but only American Sign Language letters.
- The gap: we found no ISL app where the camera checks the learner's sign, and none that both teaches and helps two
  people talk. (We only checked store pages and screenshots. We installed no app.)

## 3. What Deaf people say about sign-language tech (research/pain-voices.md)

- Deaf people are tired of "sign language gloves" and camera translators built by hearing people without them.
- A camera pointed at a deaf person "so the class can understand them" puts the work on the deaf person.
- What they ask for: hearing people who learn to sign back, and a way to get a reply.
- The face and body are part of a sign. A hands-only check misses that.
- ISL has regional signs. One sign can be signed in more than one way.
- Our rule from this: the app never calls itself a translator. It says what it knows and says when it is not sure.

## 4. The decision

- First idea (Ishaan, 28 November): an app that teaches ISL and interprets ISL.
- What changed after research: the main user is the HEARING person (a parent, sibling, classmate or teacher) who learns
  to sign back. The camera checks the learner's own sign.
- "Interpret" stays, as an honest two-way helper:
  - You speak or type, the app shows the ISL signs as video clips. This direction is strong.
  - The camera reads a signer's sign and shows the word. This direction is limited to the signs the app has learned.
- Why not a full sign-to-text translator: not buildable in 18 hours, no free ready model runs in a browser, and Deaf
  people dislike the claim.

## 5. The three parts of the app

1. Learn. Short lessons in a path. Each lesson: watch a real ISL clip (slow button, replay), read the hand notes, try
   it on camera, answer a quick quiz.
2. Camera check. The camera looks at the learner's hands and answers in three bands: "Got it", "Close" (with one tip),
   "Try again". If it cannot see the hands it says "I can't see your hands" and does not mark the learner wrong.
3. Interpret. Two directions on one screen: "You speak, it signs" and "They sign, it reads".
- Also: a Dictionary (search, categories, a page per sign) and a You page (streak, signs learned, signs to practise).
- No sign-up, no payment, no adverts.

## 6. What the first build teaches (plan)

- 30 signs with a clip to watch: 20 words and the numbers 1 to 10.
- Letters are NOT in the first build. The head checked the public dictionary copy on 28 November and found no
  single-letter clips in it (0 of 26). Letters come later, from a deaf signer's clips.
- The 20 words: Hello, Thank you, Sorry, Please, Water, Food, Help, Teacher, School, Mother, Father, Friend, Yes, No,
  Good, Bad, Name, What, Where, How.
- All 20 word clips were found live on 28 November in a public copy of the government ISLRTC dictionary. Together they
  are 19.4 MB. Every clip is signed by a deaf signer (ISLRTC's own statement).
- The head re-checked on 28 November: 20 of 20 word clips answer, 19.4 MB in total, and the number clips 1 to 10 are
  there.
- Camera check target: 12 of the 30 signs in the first build. Which 12 is decided by a 30-minute test (section 12).
  The other 18 are "watch only" and the app says so.

## 7. How the camera check works, step by step (plan)

1. The browser asks for the camera. The video stays on the device. No video is sent anywhere.
2. A free Google tool called MediaPipe Hand Landmarker runs inside the browser. It finds 21 points on each hand, up to
   2 hands. Its file is 7.8 MB.
3. The app tidies the points: moves the wrist to the centre, scales by the size of the palm, flips left-handed signers.
   Now a small hand far away and a big hand close up look the same.
4. Still signs: the app compares the points with stored examples of that sign and finds the nearest ones (called
   "nearest neighbours").
5. Moving signs: the app compares about 30 frames of points with stored recordings, allowing for faster or slower
   signing (called "dynamic time warping").
6. The distance becomes a band: Got it, Close, Try again.
7. For "Close", the app finds which finger or hand is furthest from the example and shows one tip.
- The stored examples are recorded by Ishaan and at least 2 other people with a "record examples" page in the app.
  5 recordings per sign per person.
- What it cannot do: it does not look at the face or body. It can lose track when two hands touch or cross.

## 8. How "you speak, it signs" works (plan)

1. The person types, or speaks. Speech is turned into text by the browser (Chrome). In Chrome the sound goes to Google
   to be turned into text, so this step needs internet. Typing always works.
2. The app keeps the meaning words and drops small words like "is" and "the".
3. It puts the words in ISL order with one simple rule: the question word goes last. Example: "Where is your book?"
   becomes YOUR, BOOK, WHERE.
4. For each word it plays the ISL clip. A word with no clip is shown as written text on a card, in its place in the
   sentence. Example: the name "Aarav" is shown as the written word Aarav.
5. The app says "no sign for this word yet" for those words. It does not spell words letter by letter in the first
   build, because there are no letter clips.
- The grammar rule is simple and must be checked by a deaf signer. The app labels it as a simple rule.

## 9. How "they sign, it reads" works (plan)

1. Same camera steps as the camera check.
2. The app compares the sign against all the signs it knows (12 in the first build).
3. If the best match is strong, it shows the word in large text and can read it aloud with the browser's voice.
4. If two signs are close, it asks: "Was it Water or Help?" and the signer taps one.
5. If nothing is close, it says "I don't know this sign yet". The signer can type instead.

## 10. Where everything lives (plan)

- There is no server and no database. The whole app runs in the phone or laptop browser.
- GitHub Pages (free, 1 GB site limit, HTTPS included) only hands out files: the pages, the 30 clips (about 25 MB,
  estimate), the hand-finding file (7.8 MB) and the stored examples (a small text file).
- Progress (streak, signs learned) is saved in the browser on the device. No account. No personal data collected.
- The only thing that leaves the device: the sound of speech, when the person uses the microphone in Chrome.
- Adding a new sign later needs 3 things: 1 clip, 5 recorded examples per person, 1 row in the sign list.

## 11. Options we compared

| Option | Good | Bad | Picked |
|---|---|---|---|
| A. Full sign-to-text translator | sounds impressive | not buildable in 18 hours; Deaf people reject the claim | no |
| B. Video dictionary only | easy, 1 to 2 hours | already exists (Sign Learn); no feedback | no |
| C. Learn with a camera check, plus an honest two-way helper | nobody has it for ISL; small enough to work | camera check covers only 12 signs at first | yes |
| D. Train on a big public dataset | more signs | datasets are 9 GB to 228 GB, gated or unclear licence | no |
| E. 3D avatar signer | any sentence | Deaf users prefer real deaf signers; hard to build | no |

## 12. The biggest risk and the test that settles it

- Risk: many ISL signs use two hands. The hand finder may lose track when hands touch.
- Test (30 minutes, first thing): sign all 30 signs to the camera, slowly, copying the clips. Count, for each sign,
  the frames where the hands are still found.
- Rule: a sign whose hands are found in under 80 percent of frames is "watch only". The 12 camera-checked signs are
  picked from the signs that pass, one-hand signs and numbers first.

## 13. Who does what, and when (plan; times are estimates at the measured pace of agent lanes, 10 to 30 minutes each)

| Step | What | Who | Time |
|---|---|---|---|
| S0 | The 30-minute two-hand test | Ishaan with the head agent | 30 min |
| S1 | Foundation: look, page frame, shared parts, sign list, clip fetch | 1 Opus agent | 45 min |
| S2 | Learn screens (path, lesson, quiz, done) | Sonnet agent, runs with S3 S4 S5 | 40 min |
| S3 | Camera check engine and practice screen | Sonnet agent | 45 min |
| S4 | Interpret: speak-to-sign and sign-to-word | Sonnet agent | 40 min |
| S5 | Dictionary, sign page, You page, "how the camera check works" page | Sonnet agent | 30 min |
| S6 | Record examples: Ishaan plus 2 people, 12 signs, 5 times each | Ishaan and family | 40 min |
| S7 | Tests: stranger test, normal and edge cases, real-user journeys | Sonnet testers, then one Sol audit | 45 min |
| S8 | Fixes from the audit | Sonnet agent | 30 min |
| S9 | Public repo and GitHub Pages (needs Ishaan's go) | head agent | 15 min |
| S10 | Ishaan walks through the code and records the video | Ishaan | 2 h |

- S1 starts at once. S2 to S5 run at the same time after S1. S6 runs while S2 to S5 build.
- Time to a working app: about 4 hours after go. Time to everything (video recorded): Sunday 10:00 AM, 2 hours before
  the deadline.

## 14. Checks with numbers (plan; none run yet)

| Check | Number to hit | Today |
|---|---|---|
| Stranger test: a person the app never saw signs the 12 signs, 5 times each (60 tries) | 48 of 60 "Got it" (80 percent) | not run |
| Same-person test: someone who recorded examples, 60 tries | 54 of 60 (90 percent) | not run |
| Wrong sign on purpose, 24 tries | 0 marked "Got it" more than 2 times | not run |
| Hands out of view, dark room | says "I can't see your hands", never "Try again" | not run |
| Speak-to-sign: 10 test sentences | 10 of 10 play the right clips in order | not run |
| Speed on Ishaan's phone | 15 frames a second or more | not run |
| Page size on first load | under 12 MB before clips | not run |
| Lesson journey on a phone: open, watch, camera, quiz, done | completes with 0 errors | not run |

## 15. Cost and what could go wrong

- Money: 0 rupees. Every tool is free: MediaPipe (Apache 2.0 licence), GitHub Pages, the browser's own speech tools.
- The clips come from the government ISLRTC dictionary. We credit ISLRTC and data.gov.in in the app, the repo and the
  video. ISLRTC's own FAQ (question 23, read 28 November by the research lane) allows the dictionary to be used for
  teaching and for ISL technology with credit, and not for sale. The public copy we fetch from is a third party's
  upload; that is a named risk.
- Speech-to-text works in Chrome. Safari and Firefox are not confirmed. Typing is the fallback.
- A deaf ISL signer has not yet checked the app. That check is planned and the video will say if it happened.
- Undo: the app is a folder of files. Deleting the GitHub Pages site removes it.

## 16. How we will know it helped (measures a school team can collect)

1. Before and after: a new learner signs 12 signs on camera before using the app and after 30 minutes with it. Count
   how many a second person accepts.
2. Time to a correct sign: minutes to find and copy 10 signs on YouTube versus in the app.
