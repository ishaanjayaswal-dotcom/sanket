// Lane S2 journeys: finish lesson l1 like a learner, reload, see progress kept and lesson 2 open;
// every lesson in the path opens at every step; quiz and complete addresses work on their own.
import { test, expect } from "@playwright/test";
import { mkdirSync } from "node:fs";

// The static server is python's http.server (small connection backlog) and other lanes share it: run this file's
// tests one after another per project so phone and laptop are the only two parallel browsers.
test.describe.configure({ mode: "serial" });

const shots = "docs/shots-learn";
mkdirSync(shots, { recursive: true });
const sideways = (page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

test("finish lesson 1, reload, progress is kept and lesson 2 is open", async ({ page }, info) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  const tag = info.project.name;

  await page.goto("#/");
  await page.evaluate(() => localStorage.clear());
  await page.goto("#/");
  await expect(page.locator("h2", { hasText: "Hello and Thank you" })).toBeVisible();
  await expect(page.locator(".node.lock").first()).toBeVisible(); // lesson 2 is locked at the start
  await page.screenshot({ path: `${shots}/learn-home-before-${tag}.png` });

  await page.locator("a.btn.pri:visible", { hasText: "Start" }).click();
  // Watch every sign: five steps.
  for (let i = 0; i < 5; i++) {
    await expect(page.locator(".label", { hasText: `New sign · ${i + 1} of 5` })).toBeVisible();
    await expect(page.locator("h1.word")).toBeVisible();
    if (i === 0) await page.screenshot({ path: `${shots}/learn-watch-${tag}.png` });
    // "I can't use my camera now" (camera signs) or "Next sign" / "Quick check" (watch-only signs) both move on.
    const go = page.locator(".ffoot a.btn.ghost, .ffoot a.btn.pri").filter({ hasText: /camera now|Next sign|Quick check/ });
    await go.first().click();
  }
  // Quick check: five questions, four word tiles each, Hindi under each word.
  for (let q = 0; q < 5; q++) {
    await expect(page.locator(".label", { hasText: `Quick check · ${q + 1} of 5` })).toBeVisible();
    const tiles = page.locator("button.ans");
    await expect(tiles).toHaveCount(4);
    await expect(tiles.first().locator(".hi")).not.toBeEmpty();
    // The burned-in word must not give the answer away: the label cover is part of the player.
    await tiles.nth(q % 4).click();
    await expect(page.locator(".ffoot [role=status]")).toBeVisible();
    await expect(page.locator("button.ans.right")).toHaveCount(1);
    if (q === 0) await page.screenshot({ path: `${shots}/learn-quiz-${tag}.png` });
    await page.locator(".ffoot a.btn", { hasText: "Continue" }).click();
  }
  // Done.
  await expect(page.locator("h1", { hasText: "Lesson done" })).toBeVisible();
  await expect(page.locator(".stats .stat")).toHaveCount(3);
  await expect(page.locator(".week i, .week .d").first()).toBeVisible();
  await expect(page.getByText("1 day streak")).toBeVisible();
  await expect(page.locator(".gloss .gl")).toHaveCount(5);
  expect(await sideways(page)).toBeLessThanOrEqual(0);
  await page.screenshot({ path: `${shots}/learn-done-${tag}.png` });

  // Reload on the done page: nothing is counted twice.
  const before = await page.evaluate(() => JSON.parse(localStorage.getItem("sanket.v1")));
  await page.reload();
  await expect(page.locator("h1", { hasText: "Lesson done" })).toBeVisible();
  const after = await page.evaluate(() => JSON.parse(localStorage.getItem("sanket.v1")));
  expect(after).toEqual(before);

  // Back on Learn: progress kept, lesson 1 done, lesson 2 is the one that is open.
  await page.goto("#/");
  await page.reload();
  await expect(page.locator(".node.now", { hasText: "No, Good and Bad" })).toBeVisible();
  await expect(page.locator("a.node", { hasText: "Hello and Thank you" }).locator("small")).toContainText("Done");
  expect(after.learned).toEqual(["hello", "thank-you", "please", "sorry", "yes"]);
  expect(after.streak.count).toBe(1);
  await page.screenshot({ path: `${shots}/learn-home-after-${tag}.png` });

  // Lesson 2 opens.
  await page.locator(".node.now").click();
  await expect(page.locator(".label", { hasText: "New sign · 1 of 5" })).toBeVisible();
  expect(errors).toEqual([]);
});

test("all six lessons open at every step with no page errors", async ({ page }) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.goto("#/");
  await page.evaluate(() => localStorage.clear());
  for (const l of ["l1", "l2", "l3", "l4", "l5", "l6"]) {
    for (let step = 0; step <= 10; step++) {
      await page.goto(`#/lesson/${l}/${step}`);
      await expect(page.locator("h1")).toHaveCount(1);
      await expect(page.locator("h1")).toBeVisible();
      expect(await sideways(page), `sideways scroll ${l}/${step}`).toBeLessThanOrEqual(0);
    }
  }
  expect(errors).toEqual([]);
});

test("quiz and complete addresses work on their own, and unknown lessons say so", async ({ page }) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.goto("#/");
  await page.evaluate(() => localStorage.clear());
  await page.goto("#/quiz/l2");
  await expect(page.locator("h1", { hasText: "Which sign is this?" })).toBeVisible();
  await expect(page.locator("button.ans")).toHaveCount(4);
  await page.locator("button.ans").first().click();
  await expect(page.locator(".ffoot [role=status]")).toBeVisible();
  await page.locator(".ffoot a.btn", { hasText: "Continue" }).click();
  await expect(page).toHaveURL(/#\/quiz\/l2\/1/);
  await page.evaluate(() => localStorage.clear());
  await page.goto("#/complete/l3");
  await page.reload(); // a cold open: no lesson was run in this tab
  await expect(page.locator("h1", { hasText: "Lesson done" })).toBeVisible();
  // Opening it cold saves nothing.
  expect(await page.evaluate(() => localStorage.getItem("sanket.v1"))).toBeNull();
  await page.goto("#/lesson/nope/0");
  await expect(page.getByText("No lesson here")).toBeVisible();
  await page.goto("#/complete/nope");
  await expect(page.getByText("No lesson here")).toBeVisible();
  expect(errors).toEqual([]);
});
