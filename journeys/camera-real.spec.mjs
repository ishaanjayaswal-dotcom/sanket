// Real-hands camera journey: Chrome's fake camera plays a Y4M made from an ISLRTC clip (a real signer's hands), so the
// whole camera check runs on real hands: 3-2-1, 2 s capture, hand finder, match against js/data/templates.json.
//   Y4M files: `sh eval/make_y4m.sh` (from eval/cache/clip-windows.json; see eval/clip_recordings.mjs). Ignored by git.
//   Each describe launches Chrome with --use-file-for-fake-video-capture=<that sign's y4m>.
//   Positive case : practise sign X while the camera plays X's own clip -> expect "Got it" (or "Close"; the band is
//                   printed for every case, and written to test-results/camera-real-table.txt).
//   Negative case : practise sign Y while the camera plays X's clip -> expect NOT "Got it".
// Timing: Chrome loops the file from the moment the camera opens. The test clicks Start so the 2 s capture begins when
// the loop is PRE_LEAD s into the file (just before the hands come in), the way a signer starts at the end of the 3-2-1.
// Phone width runs only the hello/yes cases (a full table is the laptop run); `CAMERA_REAL_ALL=1` runs all at phone too.
import { test, expect, chromium } from "@playwright/test";
import { readFileSync, appendFileSync, mkdirSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const INDEX = `${root}eval/cache/y4m/index.json`;
const index = existsSync(INDEX) ? JSON.parse(readFileSync(INDEX, "utf8")) : {};
const signs = JSON.parse(readFileSync(`${root}js/data/signs.json`, "utf8"));
const limits = JSON.parse(readFileSync(`${root}js/data/thresholds.json`, "utf8"));
// an uncalibrated sign (got null) is watch only at runtime: no Start button, so it is not practised (DECISIONS 25)
const camera = signs.filter((s) => s.check === "camera" && limits[s.id] && limits[s.id].got > 0).map((s) => s.id);
const SUFFIX = process.env.CAMERA_REAL_SUFFIX || ""; // "-480p" or "-43": use the files made by `sh eval/make_y4m.sh 854:480` or `640:480`
const COUNT_MS = 3000; // js/screens/practice.js COUNT_FROM seconds of count before the capture
const PRE_LEAD = 0.25; // capture starts this long after the loop starts (the file has 0.4 s of no hand first)
const MODEL_WAIT = 90000;
const fakeCam = ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"];
const NEXT = "#/lesson/l1/1";
const out = `${root}test-results/camera-real-table.txt`;
mkdirSync(`${root}test-results`, { recursive: true });

// camera clip -> signs practised against it (its own sign first, then the wrong ones). A watch-only sign has no camera
// practice (no Start button), so only camera signs are practised. Watch only: Food, Bad, Three and No (DECISIONS 18, 19;
// RESULT-F4) and, in the 4-sign cut, Water, Good, One and Two (one signer, never tested on anyone else).
// Each camera sign keeps one other camera sign as its wrong sign (the list is filtered to signs.json).
const WRONG_LIST = {
  hello: ["yes"], "thank-you": ["please"], please: ["thank-you"], food: ["yes"], yes: ["hello"],
  no: ["yes"], bad: ["hello"], three: ["hello"],
};
const WRONG = Object.fromEntries(Object.entries(WRONG_LIST).map(([k, v]) => [k, v.filter((id) => camera.includes(id))]));
const PHONE = new Set(["yes", "hello"]);

for (const cam of camera) {
  const meta = index[`${cam}${SUFFIX}`];
  test.describe(`camera plays ${cam}`, () => {
    test.skip(!meta, `no ${cam}.y4m: run node eval/clip_recordings.mjs and sh eval/make_y4m.sh`);
    for (const practising of [cam, ...(WRONG[cam] || [])]) {
      test(`practising ${practising} with the ${cam} clip as the camera`, async ({ browserName }, info) => {
        test.skip(info.project.name === "phone" && !process.env.CAMERA_REAL_ALL && !(PHONE.has(cam) && PHONE.has(practising)), "laptop run has the full table");
        test.setTimeout(180000);
        // test.use({launchOptions}) is not allowed inside a describe, so each case launches its own Chrome with this clip as the camera
        const use = info.project.use;
        const browser = await chromium.launch({ channel: "chrome", args: [...fakeCam, `--use-file-for-fake-video-capture=${root}${meta.file}`] });
        const context = await browser.newContext({ baseURL: use.baseURL, viewport: use.viewport, hasTouch: !!use.hasTouch, permissions: ["camera"] });
        const page = await context.newPage();
        try {
        const errors = [];
        page.on("pageerror", (e) => errors.push(String(e)));
        await page.addInitScript(() => {
          const md = navigator.mediaDevices;
          const real = md.getUserMedia.bind(md);
          md.getUserMedia = async (c) => { const s = await real(c); window.__camStart = performance.now(); return s; };
        });
        await page.goto(`#/practice/${practising}?next=${encodeURIComponent(NEXT)}`);
        const start = page.getByRole("button", { name: /^Start/ });
        await expect(start).toBeEnabled({ timeout: MODEL_WAIT });
        // click Start so the capture (COUNT_MS later) begins PRE_LEAD s into the looping file
        await page.evaluate(([loopMs, leadMs, countMs]) => new Promise((resolve) => {
          const want = leadMs - countMs; // click time, relative to the loop start, modulo the loop
          const now = performance.now() - window.__camStart;
          const wait = ((((want - now) % loopMs) + loopMs) % loopMs);
          setTimeout(() => { document.querySelector('[data-act="start"]').click(); resolve(); }, wait);
        }), [meta.seconds * 1000, PRE_LEAD * 1000, COUNT_MS]);
        await page.waitForFunction(() => window.__lastPractice, null, { timeout: 20000 });
        const got = await page.evaluate(() => window.__lastPractice);
        const r = got.result;
        const band = r.state === "ok" ? r.band : r.state;
        const line = `camera=${cam.padEnd(9)} practising=${practising.padEnd(9)} ${cam === practising ? "own " : "wrong"} band=${String(band).padEnd(10)} dist=${r.dist != null ? r.dist.toFixed(3) : "-"} frames=${got.frames} project=${info.project.name}`;
        console.log(line);
        appendFileSync(out, `${line}\n`);
        if (cam === practising) expect(["got", "close"], `own clip should be Got it or Close: ${line}`).toContain(band);
        else expect(band, `a different sign must not be Got it: ${line}`).not.toBe("got");
        expect(errors).toEqual([]);
        } finally {
          await browser.close();
        }
      });
    }
  });
}
