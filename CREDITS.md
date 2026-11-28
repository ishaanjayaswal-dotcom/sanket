# Credits

## Sign clips: ISLRTC

Every sign clip in `clips/` is from the **Indian Sign Language Research and Training Centre (ISLRTC)** dictionary,
published by the Government of India and listed on **data.gov.in**. Each clip is signed by a deaf signer (ISLRTC's own
statement). The ISLRTC FAQ (question 23, read 28 November 2026) allows the dictionary to be used for teaching and for
ISL technology, with credit, and not for sale. Sanket is free, has no adverts and credits ISLRTC in the app, in this repo
and in the demo video.

We fetched the clips from a public copy of the dictionary on Hugging Face (a third party's upload):
https://huggingface.co/datasets/silentone0725/Indian_Sign_Language_Data.gov_Rencoded

`tools/fetch_clips.py` downloads each file below, re-encodes it to 480p H.264 (the originals are HEVC, which many
browsers cannot play) and saves a poster frame. Nothing else is changed. In the quick check the app covers the word that
ISLRTC prints on each clip, so the clip does not give the answer away (`tools/find_labels.py`).

| Sign | Source file (under `resolve/main/` of the link above) |
|---|---|
| Hello | H/Hello.mp4 |
| Thank you | T/Thank_You.mp4 |
| Sorry | S/Sorry.mp4 |
| Please | P/Please.mp4 |
| Water | W/Water.mp4 |
| Food | F/Food.mp4 |
| Help | H/Help.mp4 |
| Teacher | T/Teacher.mp4 |
| School | S/School.mp4 |
| Mother | M/Mother.mp4 |
| Father | F/Father.mp4 |
| Friend | F/Friend.mp4 |
| Yes | Y/Yes.mp4 |
| No | N/No.mp4 |
| Good | G/Good.mp4 |
| Bad | B/Bad.mp4 |
| Name | N/Name.mp4 |
| What | W/What.mp4 |
| Where | W/Where.mp4 |
| How | H/How_(Explanation).mp4 |
| One to Ten | Numbers/1_One.mp4 to Numbers/10_Ten.mp4 |

The hand notes on each sign were written by us from the ISLRTC clips. A deaf signer has not checked them yet; the app
says so next to every note.

## Software

- MediaPipe Hand Landmarker (Google, Apache 2.0 licence) finds hand points in the browser. No video leaves the device.
- Fonts: Baloo 2 and Inter from Google Fonts (SIL Open Font Licence), loaded in `css/base.css`.
- Icons: simple line icons drawn in `js/ui/kit.js` for this app.
