// Interpret journeys (S4): speak to sign, interpret with a camera, camera refused, face to face. Phone and laptop.
import { test, expect } from "@playwright/test";
import { mkdirSync, readFileSync } from "node:fs";

const SHOTS = "docs/shots-interpret";
mkdirSync(SHOTS, { recursive: true });
const kind = (testInfo) => (testInfo.project.name === "phone" ? "phone" : "desktop");

function watch(page) {
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  return errors;
}
const noSideways = async (page) => {
  const wide = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(wide, "sideways scroll").toBeLessThanOrEqual(0);
};

test("speak: where is your book -> YOUR, BOOK, WHERE, in order, with text cards then the WHERE clip", async ({ page }, testInfo) => {
  const errors = watch(page);
  await page.goto("#/speak");
  await expect(page.locator("h1").first()).toHaveText("Interpret");
  await expect(page.locator("#sp-input")).toBeVisible();
  await page.screenshot({ path: `${SHOTS}/speak-empty-${kind(testInfo)}.png` });

  await page.fill("#sp-input", "Where is your book?");
  await page.getByRole("button", { name: "Sign it" }).click();
  const chips = page.locator("#sp-chips .gl");
  await expect(chips).toHaveCount(3);
  await expect(chips).toHaveText(["YOUR · as text", "BOOK · as text", "WHERE"]);
  await expect(page.locator("#sp-said")).toHaveText("Where is your book?");
  // first two words are written-text cards
  await expect(page.locator("[data-text-card]")).toContainText("YOUR");
  await expect(page.locator("[data-text-card]")).toContainText("no sign for this word yet");
  await page.screenshot({ path: `${SHOTS}/speak-textcard-${kind(testInfo)}.png` });
  await expect(page.locator("[data-text-card]")).toContainText("BOOK", { timeout: 6000 });
  // then WHERE's own clip plays
  const video = page.locator("#sp-stage video");
  await expect(video).toHaveAttribute("src", /clips\/where\.mp4/, { timeout: 8000 });
  await expect.poll(() => video.evaluate((v) => !v.paused && v.currentTime > 0), { timeout: 8000 }).toBe(true);
  await expect(chips.nth(2)).toHaveClass(/\bon\b/);
  await expect(page.locator("#sp-notext")).toContainText("YOUR");
  await page.screenshot({ path: `${SHOTS}/speak-clip-${kind(testInfo)}.png` });
  // replay and slow work
  await page.getByRole("button", { name: "Slow" }).click();
  await expect(page.getByRole("button", { name: "Slow" })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Play again" }).click();
  await noSideways(page);
  expect(errors).toEqual([]);
});

test("speak: a tap-to-try sentence chip signs it; unknown words show as text; filler-only gives the empty state", async ({ page }) => {
  const errors = watch(page);
  await page.goto("#/speak");
  const ex = page.locator("#sp-examples .chip");
  await expect(ex).toHaveCount(10);
  await ex.filter({ hasText: "Please help me" }).click();
  await expect(page.locator("#sp-input")).toHaveValue("Please help me");
  await expect(page.locator("#sp-chips .gl")).toHaveText(["PLEASE", "HELP", "ME · as text"]);
  await expect(page.locator("#sp-stage video")).toHaveAttribute("src", /clips\/please\.mp4/);
  await page.locator("#sp-chips .gl").nth(1).click();
  await expect(page.locator("#sp-stage video")).toHaveAttribute("src", /clips\/help\.mp4/);
  await page.fill("#sp-input", "is the");
  await page.getByRole("button", { name: "Sign it" }).click();
  await expect(page.getByText("No words to sign").first()).toBeVisible();
  await page.fill("#sp-input", "");
  await page.getByRole("button", { name: "Sign it" }).click();
  await expect(page.locator("#sp-status")).toContainText("Type or say a sentence first");
  await noSideways(page);
  expect(errors).toEqual([]);
});

test("speak: the microphone button shows only when the browser supports it", async ({ page }) => {
  await page.addInitScript(() => { delete window.SpeechRecognition; delete window.webkitSpeechRecognition; });
  await page.goto("#/speak");
  await expect(page.locator("#sp-mic")).toHaveCount(0);
  await expect(page.locator("#sp-input")).toBeVisible();
});

test("speak: microphone refused shows a plain message and typing still works", async ({ page }) => {
  const errors = watch(page);
  await page.addInitScript(() => {
    class Fake {
      start() { setTimeout(() => { this.onerror && this.onerror({ error: "not-allowed" }); this.onend && this.onend(); }, 50); }
      stop() {}
    }
    window.SpeechRecognition = Fake; window.webkitSpeechRecognition = Fake;
  });
  await page.goto("#/speak");
  await page.locator("#sp-mic").click();
  await expect(page.locator("#sp-status")).toContainText("microphone is blocked");
  await page.fill("#sp-input", "Thank you, teacher.");
  await page.getByRole("button", { name: "Sign it" }).click();
  await expect(page.locator("#sp-chips .gl")).toHaveText(["THANK YOU", "TEACHER"]);
  expect(errors).toEqual([]);
});

test("interpret: fake camera opens, hand points canvas is there, and it says plainly what it cannot do yet", async ({ page }, testInfo) => {
  const errors = watch(page);
  await page.goto("#/interpret");
  await expect(page.locator("h1").first()).toHaveText("Interpret");
  await expect(page.locator("[data-cam]")).toBeVisible();
  await page.screenshot({ path: `${SHOTS}/interpret-start-${kind(testInfo)}.png` });
  // either the camera runs and sees no hands, or the hand finder could not load (offline); both are plain states
  const noHands = page.locator('[data-status="no-hands"]');
  const modelFailed = page.getByText("The hand finder did not load");
  await expect(noHands.or(modelFailed)).toBeVisible({ timeout: 30000 });
  // with no recorded examples the card says it is not ready, in plain words, and links to Speak
  const templates = await page.evaluate(() => fetch("js/data/templates.json").then((r) => r.json()).then((j) => Object.keys(j).length > 0).catch(() => false));
  if (!templates) {
    await expect(page.locator('[data-state="not-ready"]')).toContainText("Not ready to read signs yet");
    await expect(page.getByText("It cannot read any signs yet")).toBeVisible();
  }
  await expect(page.getByText("A helper, not an interpreter").first()).toBeVisible();
  await page.screenshot({ path: `${SHOTS}/interpret-nohands-${kind(testInfo)}.png` });
  await expect(page.getByRole("button", { name: "Stop reading" })).toBeVisible();
  await noSideways(page);
  // leaving the screen turns the camera off
  const live = () => page.evaluate(() => [...document.querySelectorAll("video")].some((v) => v.srcObject));
  await page.locator('a.nav[href="#/dictionary"], a.tab[href="#/dictionary"]').filter({ visible: true }).first().click();
  await expect.poll(live).toBe(false);
  expect(errors).toEqual([]);
});

test("interpret: stopping the camera shows the off state and Start works again", async ({ page }) => {
  const errors = watch(page);
  await page.goto("#/interpret");
  await expect(page.getByRole("button", { name: "Stop reading" })).toBeVisible();
  await page.getByRole("button", { name: "Stop reading" }).click();
  await expect(page.getByText("The camera is off")).toBeVisible();
  await page.getByRole("button", { name: "Start the camera" }).click();
  await expect(page.getByRole("button", { name: "Stop reading" })).toBeVisible();
  expect(errors).toEqual([]);
});

test("interpret: camera refused shows a clear state with a link to Speak", async ({ page }, testInfo) => {
  const errors = watch(page);
  await page.addInitScript(() => {
    const deny = () => Promise.reject(new DOMException("Permission denied", "NotAllowedError"));
    navigator.mediaDevices.getUserMedia = deny;
  });
  await page.goto("#/interpret");
  await expect(page.getByText("The camera is blocked")).toBeVisible();
  const link = page.getByRole("link", { name: /Speak to sign instead/ }).first();
  await expect(link).toBeVisible();
  await page.screenshot({ path: `${SHOTS}/interpret-refused-${kind(testInfo)}.png` });
  await link.click();
  await expect(page).toHaveURL(/#\/speak$/);
  await expect(page.locator("#sp-input")).toBeVisible();
  await noSideways(page);
  expect(errors).toEqual([]);
});

test("interpret: a sure word, a close pair and the unsure question show with recorded examples", async ({ page }, testInfo) => {
  const errors = watch(page);
  // The real shipped examples: the reader can read every camera sign that has examples and a calibrated limit.
  const root = new URL("..", import.meta.url);
  const read = (p) => JSON.parse(readFileSync(new URL(p, root), "utf8"));
  const signs = read("js/data/signs.json"), templates = read("js/data/templates.json"), limits = read("js/data/thresholds.json");
  const readable = signs.filter((s) => s.check === "camera" && templates[s.id] && limits[s.id] && limits[s.id].got > 0).length; // uncalibrated (got null) is watch only (DECISIONS 25)
  expect(readable).toBeGreaterThan(0);
  await page.goto("#/interpret");
  await expect(page.getByText(`It can read ${readable} signs so far`)).toBeVisible();
  // the card for each result comes from the same renderer, driven with fixed states (a live read needs real hands:
  // journeys/camera-real.spec.mjs covers that path)
  const ok = await page.evaluate(async () => {
    const m = await import("./js/screens/interpret.js");
    const byId = { water: { word: "Water" }, food: { word: "Food" } };
    return {
      sure: m.readerBody({ phase: "running", ready: true, hands: true, words: ["water"], pending: null, unknown: false }, { byId }),
      unsure: m.readerBody({ phase: "running", ready: true, hands: true, words: [], pending: ["water", "food"], unknown: false }, { byId }),
    };
  });
  expect(ok.sure).toContain("Speak it");
  expect(ok.sure).toContain(">Water<");
  expect(ok.unsure).toContain("Was it Water or Food?");
  expect(ok.unsure).toContain("Neither, sign it again");
  await page.evaluate((html) => { document.querySelector("#reader-body").innerHTML = html; }, ok.unsure);
  await page.screenshot({ path: `${SHOTS}/interpret-unsure-${kind(testInfo)}.png` });
  await page.evaluate((html) => { document.querySelector("#reader-body").innerHTML = html; }, ok.sure);
  await page.screenshot({ path: `${SHOTS}/interpret-word-${kind(testInfo)}.png` });
  expect(errors).toEqual([]);
});

test("face to face: opens, shows both halves, a typed reply plays as signs, flip and close work", async ({ page }, testInfo) => {
  const errors = watch(page);
  await page.goto("#/facetoface");
  await expect(page.locator("h1").first()).toHaveText("Face to face");
  await expect(page.locator(".half.far")).toBeVisible();
  await expect(page.locator(".half.near")).toBeVisible();
  await expect(page.locator("[data-cam]")).toBeVisible();
  await page.screenshot({ path: `${SHOTS}/facetoface-${kind(testInfo)}.png` });
  await page.fill("#ff-input", "Please help me");
  await page.getByRole("button", { name: "Sign my reply" }).click();
  await expect(page.locator("#ff-said")).toHaveText('"Please help me"');
  await expect(page.locator("#ff-stage video")).toHaveAttribute("src", /clips\/please\.mp4/);
  await page.screenshot({ path: `${SHOTS}/facetoface-reply-${kind(testInfo)}.png` });
  await page.getByRole("button", { name: "Flip the two sides" }).click();
  await expect(page.locator("#f2f")).toHaveClass(/swap/);
  await noSideways(page);
  await page.getByRole("link", { name: "Close face to face" }).click();
  await expect(page).toHaveURL(/#\/interpret$/);
  expect(errors).toEqual([]);
});
