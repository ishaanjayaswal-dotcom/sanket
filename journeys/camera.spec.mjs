// Camera journeys: practice (#/practice/<id>) and the record page (#/record/<id>), phone 390 and laptop 1440.
// Chrome's fake camera shows a test pattern with no hands, so the practice journey ends at "I can't see your hands";
// a real hand cannot be faked here (the unit tests cover the bands). Camera refusal is simulated by making
// getUserMedia reject, because --use-fake-ui-for-media-stream grants every prompt.
import { test, expect } from "@playwright/test";
import { readFileSync, mkdirSync } from "node:fs";
import { normalise, vecToPoints } from "../js/engine/normalise.js";

const fx = JSON.parse(readFileSync(new URL("../tests/fixtures/points.json", import.meta.url)));
const shots = new URL("../docs/shots-camera/", import.meta.url).pathname;
mkdirSync(shots, { recursive: true });

// 30 frames of a hand, stored the way templates.json stores them
const FLAT = vecToPoints(normalise([{ label: "Right", points: fx.hands.flat }]));
const templatesFor = (id) => JSON.stringify({ [id]: [{ person: "p1", frames: Array.from({ length: 30 }, () => FLAT) }, { person: "p2", frames: Array.from({ length: 30 }, () => FLAT) }] });
const NEXT = "#/lesson/l1/1";
const practiceUrl = (id) => `#/practice/${id}?next=${encodeURIComponent(NEXT)}`;
const MODEL_WAIT = 90000; // first load of the hand finder from the CDN

function watchErrors(page) {
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  return errors;
}
// remember every camera track the page opens, so a test can see that leaving turns them off
async function trackCameras(page) {
  await page.addInitScript(() => {
    window.__tracks = [];
    const md = navigator.mediaDevices;
    const real = md.getUserMedia.bind(md);
    md.getUserMedia = async (c) => { const s = await real(c); window.__tracks.push(...s.getTracks()); return s; };
  });
}
const shot = (page, name) => page.screenshot({ path: `${shots}${name}-${page.viewportSize().width}.png` });

test("practice with no examples recorded yet: calm not-ready state, camera never opens, Continue returns to the lesson", async ({ page }) => {
  const errors = watchErrors(page);
  await trackCameras(page);
  await page.route("**/js/data/templates.json", (r) => r.fulfill({ contentType: "application/json", body: "{}" }));
  await page.goto(practiceUrl("hello"));
  await expect(page.getByRole("heading", { name: "Camera check for this sign is not ready yet" })).toBeVisible();
  await expect(page.getByText("Nothing is marked wrong.").first()).toBeVisible();
  expect(await page.evaluate(() => window.__tracks.length)).toBe(0);
  await shot(page, "practice-not-ready");
  await page.getByRole("link", { name: /Continue lesson/ }).click();
  await expect(page).toHaveURL(/#\/lesson\/l1\/1$/);
  expect(errors).toEqual([]);
});

test("practice: fake camera shows no hands, so it says I can't see your hands (not Try again), saves nothing, and Continue works", async ({ page }) => {
  test.setTimeout(150000);
  const errors = watchErrors(page);
  await trackCameras(page);
  await page.route("**/js/data/templates.json", (r) => r.fulfill({ contentType: "application/json", body: templatesFor("hello") }));
  await page.goto(practiceUrl("hello"));
  await expect(page.getByRole("heading", { name: "Thank you" }).or(page.getByRole("heading", { name: "Hello" })).first()).toBeVisible();
  const start = page.getByRole("button", { name: /^Start/ });
  await expect(start).toBeEnabled({ timeout: MODEL_WAIT });
  await expect(page.getByText("Video stays on this device")).toBeVisible();
  await shot(page, "practice-ready");
  await start.click();
  await expect(page.locator("[data-count]")).toHaveText("3");
  await shot(page, "practice-count");
  await expect(page.locator('[data-result="cannot-see"]')).toBeVisible({ timeout: 15000 });
  await expect(page.getByText("I can't see your hands")).toBeVisible();
  await expect(page.locator('[data-result="again"]')).toHaveCount(0);
  await expect(page.getByText("This is not a wrong answer")).toBeVisible();
  await shot(page, "practice-cannot-see");
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("sanket.v1") || "{}").results || {});
  expect(saved.hello).toBeUndefined(); // "cannot see" is never saved as a result
  const frames = await page.evaluate(() => window.__lastPractice.frames);
  expect(frames).toBeGreaterThan(0);
  expect(await page.evaluate(() => window.__tracks.some((t) => t.readyState === "live"))).toBe(true);
  await page.getByRole("link", { name: "Learn without the camera" }).click();
  await expect(page).toHaveURL(/#\/lesson\/l1\/1$/);
  // leaving the page turned the camera off
  await expect.poll(() => page.evaluate(() => window.__tracks.length > 0 && window.__tracks.every((t) => t.readyState === "ended"))).toBe(true);
  expect(errors).toEqual([]);
});

test("practice: Try again after I can't see your hands runs the count again", async ({ page }) => {
  test.setTimeout(150000);
  const errors = watchErrors(page);
  await page.route("**/js/data/templates.json", (r) => r.fulfill({ contentType: "application/json", body: templatesFor("hello") }));
  await page.goto(practiceUrl("hello"));
  await page.getByRole("button", { name: /^Start/ }).click({ timeout: MODEL_WAIT });
  await expect(page.locator('[data-result="cannot-see"]')).toBeVisible({ timeout: 15000 });
  await page.getByRole("button", { name: /Try again/ }).click();
  await expect(page.locator("[data-count]")).toHaveText("3");
  await expect(page.locator('[data-result="cannot-see"]')).toBeVisible({ timeout: 15000 });
  expect(errors).toEqual([]);
});

test("practice: camera refused shows the blocked state and a way to carry on", async ({ page }) => {
  const errors = watchErrors(page);
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException("Permission denied", "NotAllowedError"));
  });
  await page.route("**/js/data/templates.json", (r) => r.fulfill({ contentType: "application/json", body: templatesFor("hello") }));
  await page.goto(practiceUrl("hello"));
  await expect(page.locator('[data-problem="camera-denied"]')).toBeVisible({ timeout: 20000 });
  await expect(page.getByText("The camera is blocked")).toBeVisible();
  await shot(page, "practice-refused");
  await page.getByRole("link", { name: "Learn without the camera" }).click();
  await expect(page).toHaveURL(/#\/lesson\/l1\/1$/);
  expect(errors).toEqual([]);
});

test("practice: no camera on the device", async ({ page }) => {
  const errors = watchErrors(page);
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException("none", "NotFoundError"));
  });
  await page.route("**/js/data/templates.json", (r) => r.fulfill({ contentType: "application/json", body: templatesFor("hello") }));
  await page.goto(practiceUrl("hello"));
  await expect(page.locator('[data-problem="camera-missing"]')).toBeVisible({ timeout: 20000 });
  await expect(page.getByRole("link", { name: "Learn without the camera" })).toBeVisible();
  expect(errors).toEqual([]);
});

test("practice: a watch-only sign and an unknown sign are calm, never an error", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto(`#/practice/sorry?next=${encodeURIComponent(NEXT)}`);
  await expect(page.getByRole("heading", { name: /watch only|not ready/ })).toBeVisible();
  await page.goto("#/practice/zebra");
  await expect(page.getByText("This sign does not exist.")).toBeVisible();
  expect(errors).toEqual([]);
});

test("record: pick a sign, record one take, see the share with hands, download valid JSON, redo, clear asks first", async ({ page }) => {
  test.setTimeout(150000);
  const errors = watchErrors(page);
  await trackCameras(page);
  await page.goto("#/record");
  await expect(page.getByRole("button", { name: "p1", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("link", { name: /Hello/ })).toBeVisible();
  await shot(page, "record-picker");
  await page.getByRole("button", { name: "p2", exact: true }).click();
  await page.getByRole("button", { name: "p1", exact: true }).click();
  await page.getByRole("link", { name: /Hello/ }).click();
  await expect(page).toHaveURL(/#\/record\/hello$/);
  const take = page.getByRole("button", { name: /^Record take 1/ });
  await expect(take).toBeEnabled({ timeout: MODEL_WAIT });
  await shot(page, "record-ready");
  await take.click();
  await expect(page.locator("[data-count]")).toHaveText("3");
  await expect(page.locator("[data-seen='1']")).toBeVisible({ timeout: 15000 });
  await expect(page.locator("[data-seen='1']")).toHaveText("0%"); // the fake camera shows no hands
  await expect(page.getByText(/Take 1: hands in 0% of frames/)).toBeVisible();
  await expect(page.getByText(/too few/)).toBeVisible();
  await shot(page, "record-take");
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem("sanket.rec.v1")));
  expect(stored.person).toBe("p1");
  expect(stored.takes).toHaveLength(1);
  expect(stored.takes[0].frames.length).toBeGreaterThan(0);
  expect(stored.takes[0].frames.length).toBeLessThanOrEqual(30);
  const fps = await page.evaluate(() => window.__fps);
  test.info().annotations.push({ type: "fps", description: `landmarks.js ${fps} fps` });
  // download
  const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download recordings" }).click()]);
  expect(dl.suggestedFilename()).toBe("sanket-recordings-p1.json");
  const path = test.info().outputPath("rec.json");
  await dl.saveAs(path);
  const file = JSON.parse(readFileSync(path, "utf8"));
  expect(Object.keys(file).sort()).toEqual(["person", "takes"]);
  expect(file.person).toBe("p1");
  expect(file.takes).toHaveLength(1);
  expect(Object.keys(file.takes[0]).sort()).toEqual(["frames", "seen", "signId", "take"]);
  expect(file.takes[0].signId).toBe("hello");
  expect(file.takes[0].take).toBe(1);
  expect(file.takes[0].frames[0]).toHaveLength(21);
  // redo replaces take 1 instead of adding a second
  await page.getByRole("button", { name: "Redo" }).click();
  await expect(page.locator("[data-count]")).toHaveText("3");
  await expect(page.locator("[data-seen='1']")).toBeVisible({ timeout: 15000 });
  expect((await page.evaluate(() => JSON.parse(localStorage.getItem("sanket.rec.v1")).takes)).length).toBe(1);
  // clear asks first: dismissing keeps the take, accepting clears it
  page.once("dialog", (d) => d.dismiss());
  await page.getByRole("button", { name: /^Clear p1/ }).click();
  expect((await page.evaluate(() => JSON.parse(localStorage.getItem("sanket.rec.v1")).takes)).length).toBe(1);
  page.once("dialog", (d) => { expect(d.message()).toContain("Clear the 1 takes of p1"); d.accept(); });
  await page.getByRole("button", { name: /^Clear p1/ }).click();
  expect((await page.evaluate(() => JSON.parse(localStorage.getItem("sanket.rec.v1")).takes)).length).toBe(0);
  await expect(page.locator("[data-seen='1']")).toHaveCount(0);
  // leaving turns the camera off
  await page.goto("#/");
  await expect.poll(() => page.evaluate(() => window.__tracks.length > 0 && window.__tracks.every((t) => t.readyState === "ended"))).toBe(true);
  expect(errors).toEqual([]);
});

test("record: camera refused shows the blocked state", async ({ page }) => {
  const errors = watchErrors(page);
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException("Permission denied", "NotAllowedError"));
  });
  await page.goto("#/record/hello");
  await expect(page.locator('[data-problem="camera-denied"]')).toBeVisible({ timeout: 20000 });
  await shot(page, "record-refused");
  expect(errors).toEqual([]);
});

test("record: a watch-only sign has nothing to record", async ({ page }) => {
  await page.goto("#/record/sorry");
  await expect(page.getByText("Only camera-checked signs need recorded examples.")).toBeVisible();
});

test("no sideways scroll on the camera screens", async ({ page }) => {
  for (const r of [practiceUrl("hello"), "#/record", "#/record/hello"]) {
    await page.goto(r);
    await page.waitForTimeout(600);
    const wide = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(wide, `sideways scroll on ${r}`).toBeLessThanOrEqual(0);
  }
});
