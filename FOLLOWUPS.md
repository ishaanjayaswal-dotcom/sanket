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
| A17 | audit | `#/%ZZ` crashes the router; the microphone has no note that the browser may send speech away for recognition | small; queued right after the Must fixes |
